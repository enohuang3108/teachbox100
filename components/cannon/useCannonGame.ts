"use client";

import { clearReview, logAnswer } from "@/lib/questions/review";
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

/** 一局開始那一刻的題庫與規則；遊戲中改設定不會動到它，重新開始才換一份 */
export interface Round {
  bankId: string | null;
  bank: Question[];
  cap: Difficulty;
  durability: number;
}

/** round 換一份就開新的一局；paused 時倒數與冷卻都停住 */
export function useCannonGame(round: Round, names: [string, string], paused: boolean): CannonGame {
  const makeGame = useCallback(
    () => createGame(round.bank, round.cap, { durability: round.durability }, defaultRng),
    [round],
  );
  const [state, setState] = useState<GameState>(makeGame);

  const restart = useCallback(() => {
    clearReview("quiz-cannon");
    setState(makeGame());
  }, [makeGame]);
  useEffect(restart, [restart]);

  useEffect(() => {
    if (paused || state.phase !== "countdown") return;
    const timeout = window.setTimeout(() => setState(tickCountdown), 1000);
    return () => window.clearTimeout(timeout);
  }, [paused, state.phase, state.countdown]);

  const casting = state.casting?.seconds ?? 0;
  useEffect(() => {
    if (paused || state.phase !== "quiz" || casting <= 0) return;
    const timeout = window.setTimeout(() => setState(tickCasting), 1000);
    return () => window.clearTimeout(timeout);
  }, [paused, state.phase, casting]);

  useCooldown(state, "red", paused, setState);
  useCooldown(state, "blue", paused, setState);

  return useMemo(
    () => ({
      state,
      markReady: (side: Side) => setState((current) => markReady(current, side)),
      answer: (side: Side, choice: string) => {
        const question = state.lanes[side].current;
        // 規則說這一下不算（冷卻中、對方在下棋）就不記
        if (question && answerQuestion(state, side, choice, defaultRng) !== state)
          logAnswer("quiz-cannon", question, { who: side === "red" ? names[0] || "紅隊" : names[1] || "藍隊", choice, correct: choice === question.answer });
        setState((current) => answerQuestion(current, side, choice, defaultRng));
      },
      restart,
      end: () => setState(endGame),
    }),
    [state, restart, names],
  );
}

function useCooldown(
  state: GameState,
  side: Side,
  paused: boolean,
  setState: (update: (current: GameState) => GameState) => void,
) {
  const cooldown = state.lanes[side].cooldown;
  useEffect(() => {
    if (paused || state.phase !== "quiz" || cooldown <= 0) return;
    const timeout = window.setTimeout(() => setState((current) => tickCooldown(current, side)), 1000);
    return () => window.clearTimeout(timeout);
  }, [paused, state.phase, cooldown, side, setState]);
}
