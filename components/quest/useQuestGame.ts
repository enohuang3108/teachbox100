"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  answerQuestion,
  createGame,
  markReady,
  tickCooldown,
  tickCountdown,
  type GameState,
  type Rules,
  type Side,
} from "@/lib/quest/game";
import { defaultRng } from "@/lib/monopoly/rng";
import type { Difficulty, Question } from "@/lib/questions/types";

export interface QuestGame {
  state: GameState;
  markReady: (side: Side) => void;
  answer: (side: Side, choice: string) => void;
  restart: () => void;
}

export function useQuestGame(bank: Question[], cap: Difficulty, rules: Rules): QuestGame {
  const { mode, monsters, hearts } = rules;
  const makeGame = useCallback(
    () => createGame(bank, cap, { mode, monsters, hearts }, defaultRng),
    [bank, cap, mode, monsters, hearts],
  );
  const [state, setState] = useState<GameState>(makeGame);

  const restart = useCallback(() => setState(makeGame()), [makeGame]);
  useEffect(restart, [restart]);

  useEffect(() => {
    if (state.phase !== "countdown") return;
    const timeout = window.setTimeout(() => setState(tickCountdown), 1000);
    return () => window.clearTimeout(timeout);
  }, [state.phase, state.countdown]);

  useCooldown(state, "red", setState);
  useCooldown(state, "blue", setState);

  return useMemo(
    () => ({
      state,
      markReady: (side: Side) => setState((current) => markReady(current, side)),
      answer: (side: Side, choice: string) =>
        setState((current) => answerQuestion(current, side, choice)),
      restart,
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
