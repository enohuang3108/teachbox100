import { expect, it } from "vitest";
import { DEFAULT_CELLS } from "@/components/territory-lite/unit";
import { DEFAULT_QUESTIONS } from "@/lib/questions/default-questions";
import { boardCells, playableOf } from "./rules";

it("自動照題數變大，最大到「中」；自己選的不受限", () => {
  expect([6, 30, 100, 500].map((n) => boardCells("auto", n))).toEqual([6, 15, 20, 20]);
  expect(boardCells("large", 6)).toBe(35);
});

// 自己引擎的啟動程式不能載題庫，格數寫死；示範題庫改了題數，第一格的島會先蓋錯大小再重蓋
it("啟動程式寫死的格數就是示範題庫自動排出來的格數", () => {
  expect(DEFAULT_CELLS).toBe(boardCells("auto", playableOf(DEFAULT_QUESTIONS, "hard").length));
});
