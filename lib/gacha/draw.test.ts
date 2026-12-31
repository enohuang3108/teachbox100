import { describe, expect, it } from "vitest";
import { remainingIds } from "./draw";

describe("扭蛋機裡還剩哪些", () => {
  it("一開始全部都在", () => {
    expect(remainingIds(3, [], null, false)).toEqual([0, 1, 2]);
  });

  it("收起來的模式：抽過的和正在打開的都不在，抽完就空了", () => {
    expect(remainingIds(3, [1], 2, false)).toEqual([0]);
    expect(remainingIds(3, [1, 2, 0], null, false)).toEqual([]);
  });

  it("放回去的模式：只少正在打開的那一顆，按繼續就回來", () => {
    expect(remainingIds(3, [1, 1], 1, true)).toEqual([0, 2]);
    expect(remainingIds(3, [1, 1, 0], null, true)).toEqual([0, 1, 2]);
  });
});
