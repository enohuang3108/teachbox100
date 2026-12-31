"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EASE_AFTER, HOLD_MS, arrive, bring, createGame, stepMs, tap, tick, undo, type Cell, type Cost, type Game, type Mode, type Speed, type TapEvent } from "@/lib/rail-rush/game";
import { clearReview } from "@/lib/questions/review";
import { createTeamGame, newSeed } from "@/lib/rail-rush/team";
import { ARRIVED_HOLD_MS, CRASH_MS, arriveMs, type Scene } from "./view";

const COUNT = 3;
const NONE: Cost = { wood: 0, stone: 0 };

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * 設定頁（round 0）按開始，或換地圖後在準備畫面按開始 → 倒數 3、2、1 → 火車停站（可以先清路鋪軌）→ 每 STEP_MS 走一格 → 進站或出事的運鏡 → 結果。
 * 進站後還有下一關就直接換地圖接著倒數，最後一關才有結果。
 * paused 時火車停住（答題不算暫停）；運鏡已經分出勝負，不受影響。
 * crew：多人連線現在有幾個人，決定火車多快。
 * firstMap：第一局用的地圖（自己引擎的頁面在 React 之前就先畫了那張）；不給就現場排一張。
 */
export function useRailGame(mode: Mode, speed: Speed, stages: number, paused: boolean, firstMap?: () => Game, crew = 1) {
  const [round, setRound] = useState(0);
  const [game, setGame] = useState(() => (firstMap && typeof window !== "undefined" ? firstMap() : createGame(mode)));
  const [ready, setReady] = useState(false);
  const [ended, setEnded] = useState(false);
  const [countdown, setCountdown] = useState(COUNT);
  const [hold, setHold] = useState(HOLD_MS / 1000);
  /** 這一關開始時從上一關帶來多少：失敗重來照樣給這些 */
  const [brought, setBrought] = useState<Cost>(NONE);
  /** 這一關連續失敗幾次：卡住時火車慢一級 */
  const [fails, setFails] = useState(0);

  /** after 是剛過關的那一局：接著開下一關；不給就從第 1 關開始 */
  const loadMap = useCallback((next: Mode, wait: boolean, stage = 1, after?: Game, failed = 0, left: Cost = after ?? NONE) => {
    if (stage === 1) clearReview("rail-rush"); // 從頭開始的一局；過關接下一關、從失敗那關再來都接著記
    const map = next === "team" ? createTeamGame({ seed: newSeed(), stage, avoid: after?.theme ?? null }) : createGame(next, Math.random, stage, after?.theme);
    setGame(bring(map, left));
    setBrought({ wood: left.wood, stone: left.stone });
    setReady(wait);
    setFails(failed);
    setEnded(false);
    setCountdown(COUNT);
    setHold(HOLD_MS / 1000);
  }, []);

  const restart = useCallback(
    (next: Mode = mode, wait = true, stage = 1, failed = 0, left?: Cost) => {
      loadMap(next, wait, stage, undefined, failed, left);
      setRound((r) => r + 1);
    },
    [mode, loadMap],
  );

  const reset = () => {
    loadMap("solo", false);
    setRound(0);
  };

  /** 設定卡按開始：第一局就用運鏡裡那張地圖，鏡頭直接接過去；之後是新地圖。都不再停準備畫面 */
  const start = (next: Mode) => {
    if (round > 0 || next === "team") return restart(next, false);
    clearReview("rail-rush");
    setRound(1);
  };

  // round 0 是設定頁，不跑時間
  const running = round > 0 && !ready && !paused && !game.connected && game.status === "playing";
  const pace = stepMs(game.mode, speed, crew, fails >= EASE_AFTER);
  /** 這一拍還剩多久：暫停再繼續要接著走，不能重新算一整格 */
  const beat = useRef({ key: "", ms: 0 });
  useEffect(() => {
    if (!running) return;
    const key = [round, countdown, hold, game.head].join();
    if (beat.current.key !== key) beat.current = { key, ms: countdown > 0 || hold > 0 ? 1000 : pace };
    const since = Date.now();
    const id = window.setTimeout(
      () => {
        if (countdown > 0) setCountdown(countdown - 1);
        else if (hold > 0) setHold(hold - 1);
        else setGame(tick);
      },
      beat.current.ms,
    );
    return () => {
      window.clearTimeout(id);
      beat.current.ms = Math.max(0, beat.current.ms - (Date.now() - since));
    };
    // 人數變了從下一格才換速度
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, countdown, hold, game.head, round]);

  const scene: Scene =
    round === 0 || ready ? "ready" : game.connected ? "arrive" : game.status === "lost" ? "crash" : "play";
  useEffect(() => {
    if (scene !== "arrive" && scene !== "crash") return;
    const id = window.setTimeout(
      () => {
        if (scene === "arrive" && game.stage < stages) {
          loadMap(game.mode, false, game.stage + 1, game);
          setRound((r) => r + 1);
          return;
        }
        setGame(arrive);
        setEnded(true);
      },
      still() ? 0 : scene === "crash" ? CRASH_MS : arriveMs(game.path.length - 1 - game.head) + ARRIVED_HOLD_MS,
    );
    return () => window.clearTimeout(id);
    // 只在運鏡開始時排一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, round]);

  const tappable = scene === "play" && countdown === 0;
  const press = (cell: Cell): TapEvent => {
    if (!tappable) return null;
    const result = tap(game, cell);
    // 兩指同時點時以最新的局面為準
    setGame((current) => tap(current, cell).game);
    return result.event;
  };

  /** 拆掉盡頭那段鐵軌；回傳有沒有拆成 */
  const pull = (cell: Cell) => {
    if (!tappable || undo(game, cell) === game) return false;
    setGame((current) => undo(current, cell));
    return true;
  };

  return { game, pace, round, scene, ended, countdown, hold, tappable, press, pull, start, restart, reset,
    /** 失敗從那一關再來（換新地圖），過關從第 1 關再玩一次 */
    again: () => (game.status === "lost" ? restart(mode, true, game.stage, fails + 1, brought) : restart()),
    begin: () => setReady(false) };
}

export type RailGame = ReturnType<typeof useRailGame>;
