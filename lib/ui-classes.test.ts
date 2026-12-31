import { expect, it } from "vitest";
import { answerTextClass } from "./ui-classes";

it("回答 1–6 字用中等字級、7 字以上較小，表情符號算一個字", () => {
  for (const scale of ["page", "board"] as const) {
    const short = answerTextClass("呼吸", scale);
    const long = answerTextClass("植物製造養分的", scale);
    expect(long).not.toBe(short);
    expect(answerTextClass("一二三四五六", scale)).toBe(short);
    expect(answerTextClass("😀".repeat(6), scale)).toBe(short);
    expect(answerTextClass(1234567, scale)).toBe(long);
  }
});
