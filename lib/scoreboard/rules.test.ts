import { describe, expect, it } from "vitest";
import { digits, leaders, teamColor } from "./rules";

describe("領先的格子", () => {
  it.each<[string, number[], number[]]>([
    ["只有一組最高", [3, 5, 2], [1]],
    ["兩三組同分一起亮", [5, 5, 2, 5], [0, 1, 3]],
    ["同分的太多就都不亮", [5, 5, 5, 5, 1], []],
    ["每組都同分", [2, 2], []],
    ["還沒有人得分", [0, 0, 0], []],
    ["大家都被扣到負分", [-1, -3], []],
  ])("%s", (_, scores, expected) => {
    expect([...leaders(scores)]).toEqual(expected);
  });
});

it("八組以內才用顏色分辨", () => {
  expect(new Set(Array.from({ length: 8 }, (_, i) => teamColor(i, 8))).size).toBe(8);
  expect(teamColor(0, 9)).toBeUndefined();
});

it("字級照最長的分數算，至少留兩位", () => {
  expect(digits([0, 5])).toBe(2);
  expect(digits([7, 128])).toBe(3);
  expect(digits([7, -12])).toBe(3);
});
