"use client";

import { useSound } from "@/lib/hooks/useSound";
import { makeNextQuestion, type Question } from "@/lib/math/multiplication";
import type { MultiplicationSetup } from "@/lib/math/share";
import type { QuestionDeck } from "@/lib/questions/deck";
import { useEffect, useRef, useState } from "react";

// 答對就自己跳下一題；答錯多留一會兒，讓孩子看清楚正確答案在哪
const RIGHT_MS = 620;
const WRONG_MS = 1240;

export interface Answered {
  a: number;
  b: number;
  picked: number;
  answer: number;
}

/** 一輪練習：開始時記下這一輪的範圍與題數，之後改設定不影響正在做的這一輪 */
export function useQuiz(sound: boolean) {
  const [round, setRound] = useState<MultiplicationSetup>({ tables: [], count: 0 });
  const [question, setQuestion] = useState<Question | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [history, setHistory] = useState<Answered[]>([]);
  const [finished, setFinished] = useState(false);
  const deck = useRef<QuestionDeck | null>(null);
  const timer = useRef(0);
  const { playCorrectSound, playWrongSound } = useSound();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const next = (tables: number[]) => {
    const drawn = makeNextQuestion(tables, deck.current);
    deck.current = drawn.questionDeck;
    setQuestion(drawn.question);
    setPicked(null);
  };

  const start = (setup: MultiplicationSetup) => {
    window.clearTimeout(timer.current);
    deck.current = null;
    setRound(setup);
    setHistory([]);
    setFinished(false);
    next(setup.tables);
  };

  /** 離開這一輪：排好的下一題也取消 */
  const stop = () => {
    window.clearTimeout(timer.current);
    setFinished(false);
    setQuestion(null);
  };

  const answer = (value: number) => {
    if (picked !== null || !question) return;
    const right = value === question.answer;
    if (sound) (right ? playCorrectSound : playWrongSound)();
    setPicked(value);
    setHistory([...history, { a: question.a, b: question.b, picked: value, answer: question.answer }]);
    const done = history.length + 1 >= round.count;
    timer.current = window.setTimeout(() => (done ? setFinished(true) : next(round.tables)), right ? RIGHT_MS : WRONG_MS);
  };

  return {
    round,
    question,
    picked,
    history,
    finished,
    /** 現在是第幾題 */
    number: Math.min(history.length + (picked === null ? 1 : 0), round.count),
    correct: history.filter((h) => h.picked === h.answer).length,
    start,
    stop,
    answer,
  };
}

export type QuizRound = ReturnType<typeof useQuiz>;
