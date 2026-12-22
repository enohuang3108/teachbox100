"use client";

import { useCallback, useEffect, useState } from "react";
import { HOLD_MS, START_WOOD, STEP_MS, arrive, createGame, tap, tick, type Cell, type Game, type Level, type TapEvent } from "@/lib/rail-rush/game";
import { ARRIVED_HOLD_MS, CRASH_MS, arriveMs, type Scene } from "./view";

const COUNT = 3;

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * 設定頁（round 0）按開始，或換地圖後在準備畫面按開始 → 倒數 3、2、1 → 火車停站（可以先清路鋪軌）→ 每 STEP_MS 走一格 → 進站或出事的運鏡 → 結果。
 * paused 時火車停住；運鏡已經分出勝負，不受影響。
 * firstMap：第一局用的地圖（自己引擎的頁面在 React 之前就先畫了那張）；不給就現場排一張。
 */
export function useRailGame(level: Level, paused: boolean, firstMap?: () => Game) {
  const [round, setRound] = useState(0);
  const [game, setGame] = useState(() => (firstMap && typeof window !== "undefined" ? firstMap() : createGame(level)));
  const [ready, setReady] = useState(false);
  const [ended, setEnded] = useState(false);
  const [countdown, setCountdown] = useState(COUNT);
  const [hold, setHold] = useState(HOLD_MS / 1000);

  const loadMap = useCallback((next: Level, wait: boolean) => {
    setGame(createGame(next));
    setReady(wait);
    setEnded(false);
    setCountdown(COUNT);
    setHold(HOLD_MS / 1000);
  }, []);

  const restart = useCallback(
    (next: Level = level, wait = true) => {
      loadMap(next, wait);
      setRound((r) => r + 1);
    },
    [level, loadMap],
  );

  const reset = (next: Level) => {
    loadMap(next, false);
    setRound(0);
  };

  /** 設定卡按開始：第一局就用運鏡裡那張地圖，鏡頭直接接過去；之後是新地圖。都不再停準備畫面 */
  const start = (next: Level) => {
    if (round > 0) return restart(next, false);
    setGame((current) => ({ ...current, level: next, wood: next === "hard" ? START_WOOD : 0 }));
    setRound(1);
  };

  // round 0 是設定頁，不跑時間
  const running = round > 0 && !ready && !paused && !game.connected && game.status === "playing";
  useEffect(() => {
    if (!running) return;
    const id = window.setTimeout(
      () => {
        if (countdown > 0) setCountdown(countdown - 1);
        else if (hold > 0) setHold(hold - 1);
        else setGame(tick);
      },
      countdown > 0 || hold > 0 ? 1000 : STEP_MS,
    );
    return () => window.clearTimeout(id);
  }, [running, countdown, hold, game.head, round]);

  const scene: Scene =
    round === 0 || ready ? "ready" : game.connected ? "arrive" : game.status === "lost" ? "crash" : "play";
  useEffect(() => {
    if (scene !== "arrive" && scene !== "crash") return;
    const id = window.setTimeout(
      () => {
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

  return { game, round, scene, ended, countdown, hold, tappable, press, start, restart, reset, begin: () => setReady(false) };
}

export type RailGame = ReturnType<typeof useRailGame>;
