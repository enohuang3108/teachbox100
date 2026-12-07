"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  answerQuestion,
  createGame,
  endGame,
  markReady,
  tickCasting,
  tickCooldown,
  tickCountdown,
  type GameState,
  type Rules,
  type Side,
} from "@/lib/cannon/game";
import { defaultRng } from "@/lib/monopoly/rng";
import type { Difficulty, Question } from "@/lib/questions/types";

export interface CannonGame {
  state: GameState;
  markReady: (side: Side) => void;
  answer: (side: Side, choice: string) => void;
  restart: () => void;
  end: () => void;
}

export function useCannonGame(bank: Question[], cap: Difficulty, rules: Rules): CannonGame {
  const { durability } = rules;
  const makeGame = useCallback(
    () => createGame(bank, cap, { durability }, defaultRng),
    [bank, cap, durability],
  );
  const [state, setState] = useState<GameState>(makeGame);

  const restart = useCallback(() => setState(makeGame()), [makeGame]);
  useEffect(restart, [restart]);

  useEffect(() => {
    if (state.phase !== "countdown") return;
    const timeout = window.setTimeout(() => setState(tickCountdown), 1000);
    return () => window.clearTimeout(timeout);
  }, [state.phase, state.countdown]);

  const casting = state.casting?.seconds ?? 0;
  useEffect(() => {
    if (state.phase !== "quiz" || casting <= 0) return;
    const timeout = window.setTimeout(() => setState(tickCasting), 1000);
    return () => window.clearTimeout(timeout);
  }, [state.phase, casting]);

  useCooldown(state, "red", setState);
  useCooldown(state, "blue", setState);

  return useMemo(
    () => ({
      state,
      markReady: (side: Side) => setState((current) => markReady(current, side)),
      answer: (side: Side, choice: string) =>
        setState((current) => answerQuestion(current, side, choice, defaultRng)),
      restart,
      end: () => setState(endGame),
    }),
    [state, restart],
  );
}

function useCooldown(
  state: GameState,
  side: Side,
  setState: (update: (current: GameState) => GameState) => void,
) {
  const cooldown = state.lanes[side].cooldown;
  useEffect(() => {
    if (state.phase !== "quiz" || cooldown <= 0) return;
    const timeout = window.setTimeout(() => setState((current) => tickCooldown(current, side)), 1000);
    return () => window.clearTimeout(timeout);
  }, [state.phase, cooldown, side, setState]);
}
