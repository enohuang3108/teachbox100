"use client";

import { useCallback, useEffect, useState } from "react";
import { HOLD_MS, STEP_MS, arrive, createGame, tap, tick, type Cell, type Level, type TapEvent } from "@/lib/rail-rush/game";
import { ARRIVED_HOLD_MS, CRASH_MS, arriveMs, type Scene } from "./view";

const COUNT = 3;

/** 開始前的佔位地圖用固定亂數，伺服器與瀏覽器畫出來一樣 */
const placeholder = () => {
  let seed = 7;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
};

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * 準備畫面（按開始）→ 倒數 3、2、1 → 火車停站（可以先清路鋪軌）→ 每 STEP_MS 走一格 → 進站或出事的運鏡 → 結果。
 * paused 時火車停住；運鏡已經分出勝負，不受影響。
 */
export function useRailGame(level: Level, paused: boolean) {
  const [round, setRound] = useState(0);
  const [game, setGame] = useState(() => createGame(level, placeholder()));
  const [ready, setReady] = useState(false);
  const [ended, setEnded] = useState(false);
  const [countdown, setCountdown] = useState(COUNT);
  const [hold, setHold] = useState(HOLD_MS / 1000);

  const restart = useCallback(
    (next: Level = level) => {
      setGame(createGame(next));
      setReady(true);
      setEnded(false);
      setCountdown(COUNT);
      setHold(HOLD_MS / 1000);
      setRound((r) => r + 1);
    },
    [level],
  );

  // round 0 是開始前的佔位地圖，不跑時間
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
    round === 0 ? "play" : ready ? "ready" : game.connected ? "arrive" : game.status === "lost" ? "crash" : "play";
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

  const tappable = scene === "play" && round > 0 && countdown === 0;
  const press = (cell: Cell): TapEvent => {
    if (!tappable) return null;
    const result = tap(game, cell);
    // 兩指同時點時以最新的局面為準
    setGame((current) => tap(current, cell).game);
    return result.event;
  };

  return { game, round, scene, ended, countdown, hold, tappable, press, restart, begin: () => setReady(false) };
}

export type RailGame = ReturnType<typeof useRailGame>;
