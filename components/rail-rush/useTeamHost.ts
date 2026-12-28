import { useEffect, useMemo, useRef, useState } from "react";
import { drawFromDeck, type QuestionDeck } from "@/lib/questions/deck";
import { logAnswer } from "@/lib/questions/review";
import type { Question } from "@/lib/questions/types";
import { obstacleAt, type Cell } from "@/lib/rail-rush/game";
import { publish, sendNote, setHost, useRailRoom } from "@/lib/rail-rush/room";
import { JOB_SECONDS, age, canClaim, colorOf, packGame, type Job } from "@/lib/rail-rush/team";
import { optionsOf } from "@/lib/territory/rules";
import { useZhuyinPreferences } from "@/lib/zhuyin";
import type { Work } from "./RailScene";
import type { RailGame } from "./useRailGame";

/**
 * 多人連線的老師端：收平板送來的「點哪一格」「選哪個答案」，決定誰在做哪一格、判對錯，再把局面送回去。
 * 回傳畫面上要有哪些工具在敲。
 */
export function useTeamHost({
  active,
  rail,
  paused,
  playable,
  ordered,
  press,
  pull,
}: {
  /** 多人模式而且已經開始 */
  active: boolean;
  rail: RailGame;
  paused: boolean;
  playable: Question[];
  ordered: boolean;
  /** 清掉或放鐵軌；quiet：沒放成也不出聲 */
  press: (cell: Cell, quiet?: boolean) => void;
  /** 拆掉盡頭那段鐵軌 */
  pull: (cell: Cell) => void;
}): Work[] {
  const { game, scene, countdown, hold, pace, ended, tappable, round } = rail;
  const players = useRailRoom((s) => s.players);
  const zhuyin = useZhuyinPreferences((s) => s.units["/rail-rush"] ?? false);
  const deck = useRef<QuestionDeck | null>(null);
  // 訊息一則一則進來，中間不會等 React 重畫，所以誰佔了哪一格記在 ref，畫面用的另存一份
  const jobs = useRef<Job[]>([]);
  const [shown, setShown] = useState<Job[]>([]);
  const update = (next: Job[]) => {
    jobs.current = next;
    setShown(next);
  };
  const drop = (gone: Job[]) => gone.forEach((job) => sendNote(job.uid, { type: "drop", id: job.id }));

  const handlers = {
    onTap: (uid: string, cell: Cell) => {
      if (!active || paused || !tappable) return;
      const target = obstacleAt(game, cell);
      // 材料不夠、或慢一步鋪到別人剛鋪的格子，都不用在大螢幕上響
      if (!target) return press(cell, true);
      if (!canClaim(jobs.current, uid, target.id)) return;
      const drawn = drawFromDeck(playable, deck.current, Math.random, ordered);
      deck.current = drawn.deck;
      const question = drawn.item;
      if (!question) return;
      update([...jobs.current, { id: target.id, uid, question, left: JOB_SECONDS }]);
      sendNote(uid, {
        type: "ask", id: target.id, kind: target.kind,
        question: { id: question.id, text: question.text, type: question.type, options: optionsOf(question) },
      });
    },
    onPull: (cell: Cell) => {
      if (active && !paused) pull(cell);
    },
    onAnswer: (uid: string, id: number, choice: string) => {
      const job = jobs.current.find((one) => one.id === id && one.uid === uid);
      const target = game.obstacles.find((o) => o.id === id);
      if (!active || !job || !target) return;
      const correct = choice === job.question.answer;
      update(jobs.current.filter((one) => one !== job));
      logAnswer("rail-rush", job.question, { who: players.find((p) => p.uid === uid)?.name, choice, correct });
      sendNote(uid, { type: "verdict", id, correct, choice, answer: job.question.answer, explanation: job.question.explanation ?? "" });
      if (correct) press(target.cell);
    },
  };
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    setHost({
      onTap: (player, cell) => latest.current.onTap(player.uid, cell),
      onPull: (cell) => latest.current.onPull(cell),
      onAnswer: (player, id, choice) => latest.current.onAnswer(player.uid, id, choice),
      // 斷線就放開，別人可以接手
      onLeave: (player) => update(jobs.current.filter((job) => job.uid !== player.uid)),
    });
    return () => setHost(null);
  }, []);

  // 換了一局、出事或進站：手上的題目都不算
  useEffect(() => {
    if (scene === "play" && active) return;
    drop(jobs.current);
    update([]);
  }, [scene, round, active]);

  const ticking = active && scene === "play" && !paused;
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => {
      if (!jobs.current.length) return;
      const next = age(jobs.current);
      drop(next.expired);
      update(next.jobs);
    }, 1000);
    return () => clearInterval(id);
  }, [ticking]);

  const order = useMemo(() => new Map(players.map((p, i) => [p.uid, i])), [players]);
  const board = useMemo(() => packGame(game), [game]);
  const working = useMemo(() => shown.map((job): [number, number] => [job.id, order.get(job.uid) ?? 0]), [shown, order]);
  // 每秒倒數不換工具：同一批人就回傳同一份，場景才不用重送
  const workKey = JSON.stringify(working);
  useEffect(() => {
    publish({
      ...board, scene: active ? scene : "lobby", countdown, hold, stepMs: pace, paused, ended,
      jobs: JSON.parse(workKey), zhuyin,
    });
  }, [board, active, scene, countdown, hold, pace, paused, ended, workKey, zhuyin]);

  return useMemo(() => (JSON.parse(workKey) as [number, number][]).map(([id, player]) => ({ id, color: colorOf(player) })), [workKey]);
}
