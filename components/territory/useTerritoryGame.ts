"use client";

import { clearReview, logAnswer } from "@/lib/questions/review";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useUnitSpeech } from "@/lib/questions/reading";
import { speakQuestion } from "@/lib/questions/speech";
import { defaultRng } from "@/lib/monopoly/rng";
import type { Difficulty, Question } from "@/lib/questions/types";
import {
  boardAspect,
  boardCells,
  drawQuestions,
  gridFor,
  leaderOf,
  newBoard,
  resolveAnswer,
  spread,
  winnerOf,
  type Board,
  type Side,
  type BoardSize,
} from "@/lib/territory/rules";

/** 結算後停留多久再出下一題。答錯留久一點，好讓兩隊看清楚正解 */
const PAUSE_CORRECT = 1400;
const PAUSE_WRONG = 2200;
/** 決勝那一題答完，先讓全班看到結果再開始演出 */
const PAUSE_FINAL = 900;
/** 朗讀後的倒數，每拍一秒 */
const COUNTDOWN_BEAT = 1000;
const NOT_READY: Record<Side, boolean> = { left: false, right: false };

export interface Flash {
  side: Side;
  correct: boolean;
  /** 按下去的那個選項；答對時要在鈕上標出來 */
  choice: string;
  /** 這題結束時才給的正解；對方還能接手時是 null —— 先講出來對方就白撿 */
  answer: string | null;
}

export interface TerritoryGame {
  board: Board;
  /** 最近一次暈開依序變色的格子，畫面拿來排先後 */
  changed: number[];
  question: Question | null;
  canAnswer: boolean;
  /** 朗讀結束後才倒數，題目保留，選項仍隱藏 */
  countdown: number | null;
  /** 開局前兩隊各按一次「準備好了」，都按了才開始倒數 */
  ready: Record<Side, boolean>;
  markReady: (side: Side) => void;
  /** 這題答錯出局的隊伍，各自選了什麼 */
  missed: Partial<Record<Side, string>>;
  flash: Flash | null;
  /** 結算停留中，按鈕先鎖住 */
  settling: boolean;
  winner: Side | null;
  over: boolean;
  /** 勝負已定、決勝的演出還在播；播完叫 conclude 才出結果 */
  deciding: boolean;
  conclude: () => void;
  asked: number;
  total: number;
  answer: (side: Side, choice: string) => void;
  restart: () => void;
  /** 提早結束，照目前的格數分勝負 */
  finish: () => void;
}

export function useTerritoryGame(
  bank: Question[],
  cap: Difficulty,
  /** 每題開搶前從幾開始倒數 */
  countdownFrom: number,
  size: BoardSize,
  names: [string, string],
  onResult?: (correct: boolean) => void,
  sound = true,
  enabled = true,
): TerritoryGame {
  const { reading, speechRate, voiceURI } = useUnitSpeech();
  const [queue, setQueue] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [board, setBoard] = useState<Board>(() => newBoard(3, 3));
  const [changed, setChanged] = useState<number[]>([]);
  const [lockedOut, setLockedOut] = useState<Side | null>(null);
  const [missed, setMissed] = useState<TerritoryGame["missed"]>({});
  const [flash, setFlash] = useState<Flash | null>(null);
  const [settling, setSettling] = useState(false);
  const [over, setOver] = useState(false);
  const [deciding, setDeciding] = useState(false);
  const [winner, setWinner] = useState<Side | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [phase, setPhase] = useState<"reading" | "countdown" | "answer">("reading");
  const [ready, setReady] = useState<Record<Side, boolean>>(NOT_READY);
  const timer = useRef<number | null>(null);

  const restart = useCallback(() => {
    clearReview("quiz-territory");
    if (timer.current) window.clearTimeout(timer.current);
    const q = drawQuestions(bank, cap, defaultRng);
    // 棋盤比例開局就定下來，中途切全螢幕只縮放、不重排，局面才不會亂
    const { cols, rows } = gridFor(boardCells(size, q.length), boardAspect());
    setQueue(q);
    setIndex(0);
    // 新的一局先等兩隊都按「準備好了」，再朗讀題目
    setCountdown(null);
    setPhase("reading");
    setReady(NOT_READY);
    setBoard(newBoard(cols, rows));
    setChanged([]);
    setLockedOut(null);
    setMissed({});
    setFlash(null);
    setSettling(false);
    setOver(false);
    setDeciding(false);
    setWinner(null);
  }, [bank, cap, size]);

  useEffect(restart, [restart]);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const started = ready.left && ready.right;
  const question = over || !started ? null : (queue[index] ?? null);
  const skipReading = useCallback(() => {
    setPhase("countdown");
    setCountdown(countdownFrom);
  }, [countdownFrom]);

  // 每一題只唸題幹；換題、重開、離開畫面或靜音時清掉舊語音與回呼。
  useEffect(() => {
    if (!enabled || !question || phase !== "reading") return;
    if (!reading || !sound) {
      skipReading();
      return;
    }
    return speakQuestion(question.text, { speechRate, voiceURI }, skipReading);
  }, [enabled, question, phase, sound, reading, speechRate, voiceURI, skipReading]);

  useEffect(() => {
    if (!enabled || over || phase !== "countdown" || countdown === null) return;
    const id = window.setTimeout(() => {
      if (countdown > 1) setCountdown(countdown - 1);
      else {
        setCountdown(null);
        setPhase("answer");
      }
    }, COUNTDOWN_BEAT);
    return () => window.clearTimeout(id);
  }, [countdown, over, phase, enabled]);

  const markReady = useCallback((side: Side) => {
    setReady((r) => r[side] ? r : { ...r, [side]: true });
  }, []);

  /** 有人贏就先演決勝，平手直接出結果 */
  const decide = useCallback((won: Side | null) => {
    setWinner(won);
    setDeciding(won !== null);
    setSettling(won !== null);
    if (!won) setOver(true);
  }, []);
  const conclude = useCallback(() => {
    setDeciding(false);
    setSettling(false);
    setOver(true);
  }, []);

  // 題目出完就用格數收尾
  useEffect(() => {
    if (!over && queue.length > 0 && index >= queue.length && !settling) {
      decide(leaderOf(board));
    }
  }, [index, queue.length, over, settling, board, decide]);

  const nextRound = useCallback(() => {
    setFlash(null);
    setSettling(false);
    setLockedOut(null);
    setMissed({});
    setIndex((i) => i + 1);
    setCountdown(null);
    setPhase("reading");
  }, []);

  const answer = useCallback(
    (side: Side, choice: string) => {
      if (!enabled || phase !== "answer" || !question || settling || over || lockedOut === side) return;
      const r = resolveAnswer(question, side, choice, lockedOut);
      const next = spread(board, r.side, r.cells);

      const won = winnerOf(next.board);
      const spreadOut = () => {
        setBoard(next.board);
        setChanged(next.changed);
      };
      // 決勝的那一手留給演出，答完先停一下
      if (!won) spreadOut();
      setLockedOut(r.lockedOut);
      if (!r.correct) setMissed((m) => ({ ...m, [side]: choice }));
      setFlash({
        side,
        correct: r.correct,
        choice,
        answer: r.roundOver ? question.answer : null,
      });
      logAnswer("quiz-territory", question, { who: side === "left" ? names[0] || "藍隊" : names[1] || "紅隊", choice, correct: r.correct });
      onResult?.(r.correct);

      if (won) {
        setSettling(true);
        timer.current = window.setTimeout(() => {
          spreadOut();
          decide(won);
        }, PAUSE_FINAL);
        return;
      }

      if (r.roundOver) {
        setSettling(true);
        timer.current = window.setTimeout(
          nextRound,
          r.correct ? PAUSE_CORRECT : PAUSE_WRONG,
        );
      }
      // 對方接手同一題：棋盤已經動了，但題目還在
    },
    [enabled, phase, question, settling, over, lockedOut, board, names, onResult, nextRound, decide],
  );

  const finish = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    decide(leaderOf(board));
  }, [board, decide]);

  return useMemo(
    () => ({
      board,
      changed,
      question,
      // 最後一題結算完、還沒宣布結束的那一拍，不要冒出一個「3」
      countdown: index < queue.length ? countdown : null,
      canAnswer: enabled && phase === "answer",
      ready,
      markReady,
      missed,
      flash,
      settling,
      winner,
      over,
      deciding,
      conclude,
      asked: Math.min(index + (over ? 0 : 1), queue.length),
      total: queue.length,
      answer,
      restart,
      finish,
    }),
    [
      board,
      changed,
      question,
      countdown,
      phase,
      enabled,
      ready,
      markReady,
      missed,
      flash,
      settling,
      winner,
      over,
      deciding,
      conclude,
      index,
      queue.length,
      answer,
      restart,
      finish,
    ],
  );
}
