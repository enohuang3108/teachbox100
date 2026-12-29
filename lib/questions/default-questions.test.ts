import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_QUESTIONS } from "./default-questions";
import { difficultyOf } from "./types";

describe("示範題庫", () => {
  it("簡單、普通、困難各 10 題，每個遊戲都出得了", () => {
    const count = (d: string) => DEFAULT_QUESTIONS.filter((q) => difficultyOf(q) === d).length;
    expect([count("easy"), count("normal"), count("hard")]).toEqual([10, 10, 10]);
    expect(DEFAULT_QUESTIONS.filter((q) => q.type === "short")).toEqual([]);
    expect(new Set(DEFAULT_QUESTIONS.map((q) => q.id)).size).toBe(30);
  });

  it("跟官方題庫裡的原題一字不差：那邊改了錯字，這裡也要改", () => {
    for (const question of DEFAULT_QUESTIONS) {
      const { questions } = JSON.parse(readFileSync(`content/banks/${question.id.replace(/-\d+$/, "")}.json`, "utf8")) as { questions: typeof DEFAULT_QUESTIONS };
      expect(question).toEqual(questions.find((q) => q.id === question.id));
    }
  });
});
