"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  answerQuestion,
  chooseCell,
  createGame,
  endAsDraw,
  markReady,
  tickCooldown,
  tickCountdown,
  type GameState,
  type Side,
} from "@/lib/morris/game";
import { defaultRng } from "@/lib/monopoly/rng";
import type { Difficulty, Question } from "@/lib/questions/types";

export interface MorrisGame {
  state: GameState;
  markReady: (side: Side) => void;
  answer: (side: Side, choice: string) => void;
  chooseCell: (index: number) => void;
  endAsDraw: () => void;
  restart: () => void;
}

/** paused：遊戲中打開設定時，倒數與冷卻停住，關掉接著數 */
export function useMorrisGame(bank: Question[], cap: Difficulty, paused = false): MorrisGame {
  const makeGame = useCallback(() => createGame(bank, cap, defaultRng), [bank, cap]);
  const [state, setState] = useState<GameState>(makeGame);

  const restart = useCallback(() => setState(makeGame()), [makeGame]);
  useEffect(restart, [restart]);

  useEffect(() => {
    if (paused || state.phase !== "countdown") return;
    const timeout = window.setTimeout(() => setState(tickCountdown), 1000);
    return () => window.clearTimeout(timeout);
  }, [paused, state.phase, state.countdown]);

  const redCooldown = state.lanes.red.cooldown;
  const blueCooldown = state.lanes.blue.cooldown;
  useEffect(() => {
    if (paused || state.phase !== "quiz" || redCooldown <= 0) return;
    const timeout = window.setTimeout(
      () => setState((current) => tickCooldown(current, "red")),
      1000,
    );
    return () => window.clearTimeout(timeout);
  }, [paused, state.phase, redCooldown]);
  useEffect(() => {
    if (paused || state.phase !== "quiz" || blueCooldown <= 0) return;
    const timeout = window.setTimeout(
      () => setState((current) => tickCooldown(current, "blue")),
      1000,
    );
    return () => window.clearTimeout(timeout);
  }, [paused, state.phase, blueCooldown]);

  return useMemo(
    () => ({
      state,
      markReady: (side: Side) => setState((current) => markReady(current, side)),
      answer: (side: Side, choice: string) =>
        setState((current) => answerQuestion(current, side, choice)),
      chooseCell: (index: number) => setState((current) => chooseCell(current, index)),
      endAsDraw: () => setState(endAsDraw),
      restart,
    }),
    [state, restart],
  );
}
