import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Question } from "./types";

/** 一次作答。who 是隊名或玩家名，全班一起答的不給 */
export interface Attempt {
  who?: string;
  choice: string;
  correct: boolean;
}
/** 這一局出過的一題，與每一次作答 */
export interface ReviewItem {
  question: Question;
  attempts: Attempt[];
}

/**
 * 這一局出過哪些題、誰選了什麼，結算時給老師檢討。一個單元一份，開新的一局就清掉。
 * 存在這台裝置：大富翁重整還接著玩，紀錄也要還在。
 */
export const useReview = create<{ rounds: Record<string, ReviewItem[]> }>()(
  persist(() => ({ rounds: {} }), { name: "question-review" }),
);

export function logAnswer(unit: string, question: Question, attempt: Attempt) {
  useReview.setState(({ rounds }) => {
    const items = rounds[unit] ?? [];
    const seen = items.some((item) => item.question.id === question.id);
    return {
      rounds: {
        ...rounds,
        [unit]: seen
          ? items.map((item) => (item.question.id === question.id ? { ...item, attempts: [...item.attempts, attempt] } : item))
          : [...items, { question, attempts: [attempt] }],
      },
    };
  });
}

export function clearReview(unit: string) {
  if (useReview.getState().rounds[unit]?.length) useReview.setState(({ rounds }) => ({ rounds: { ...rounds, [unit]: [] } }));
}

export const missesOf = (item: ReviewItem) => item.attempts.filter((a) => !a.correct).length;

/** 答錯越多次的越前面；一樣多的照出題順序 */
export const reviewOrder = (items: ReviewItem[]) => [...items].sort((a, b) => missesOf(b) - missesOf(a));
