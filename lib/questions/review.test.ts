import { beforeEach, describe, expect, it } from "vitest";
import { clearReview, logAnswer, missesOf, reviewOrder, useReview } from "./review";
import type { Question } from "./types";

const q = (id: string): Question => ({ id, type: "boolean", text: id, answer: "是" });
const items = (unit: string) => useReview.getState().rounds[unit] ?? [];

describe("檢討紀錄", () => {
  beforeEach(() => useReview.setState({ rounds: {} }));

  it("同一題的作答收在一起，答錯多的排前面，一樣多照出題順序", () => {
    logAnswer("a", q("1"), { who: "紅隊", choice: "是", correct: true });
    logAnswer("a", q("2"), { who: "紅隊", choice: "否", correct: false });
    logAnswer("a", q("3"), { who: "紅隊", choice: "否", correct: false });
    logAnswer("a", q("3"), { who: "藍隊", choice: "否", correct: false });
    logAnswer("a", q("4"), { choice: "是", correct: true });
    expect(reviewOrder(items("a")).map((i) => [i.question.id, missesOf(i)])).toEqual([["3", 2], ["2", 1], ["1", 0], ["4", 0]]);
    expect(items("a")[2].attempts.map((a) => a.who)).toEqual(["紅隊", "藍隊"]);
  });

  it("各單元分開記，清掉一個不動另一個", () => {
    logAnswer("a", q("1"), { choice: "是", correct: true });
    logAnswer("b", q("1"), { choice: "是", correct: true });
    clearReview("a");
    expect(items("a")).toEqual([]);
    expect(items("b")).toHaveLength(1);
  });
});
