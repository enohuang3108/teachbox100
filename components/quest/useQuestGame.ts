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

/** paused：遊戲中打開設定時，倒數與冷卻停住，關掉接著數 */
export function useQuestGame(bank: Question[], cap: Difficulty, rules: Rules, paused = false): QuestGame {
  const { mode, monsters, hearts } = rules;
  const makeGame = useCallback(
    () => createGame(bank, cap, { mode, monsters, hearts }, defaultRng),
    [bank, cap, mode, monsters, hearts],
  );
  const [state, setState] = useState<GameState>(makeGame);

  const restart = useCallback(() => setState(makeGame()), [makeGame]);
  useEffect(restart, [restart]);

  useEffect(() => {
    if (paused || state.phase !== "countdown") return;
    const timeout = window.setTimeout(() => setState(tickCountdown), 1000);
    return () => window.clearTimeout(timeout);
  }, [paused, state.phase, state.countdown]);

  useCooldown(state, "red", setState, paused);
  useCooldown(state, "blue", setState, paused);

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
  paused: boolean,
) {
  const cooldown = state.lanes[side].cooldown;
  useEffect(() => {
    if (paused || state.phase !== "quiz" || cooldown <= 0) return;
    const timeout = window.setTimeout(() => setState((current) => tickCooldown(current, side)), 1000);
    return () => window.clearTimeout(timeout);
  }, [paused, state.phase, cooldown, side, setState]);
}
