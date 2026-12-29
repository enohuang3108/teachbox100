import { describe, expect, it } from "vitest";
import { evaluate, valueOf } from "./expression";

describe("驗算式", () => {
  it.each<[string, number | boolean | string]>([
    ["3+5*2", 13],
    ["(3+5)×2÷4", 4],
    ["-2^2", -4],
    ["2^-1", 0.5],
    ["10-3-2", 5],
    ["1/2+1/3=5/6", true],
    ["0.1+0.2=0.3", true],
    ["47<74", true],
    ["7 ? 9", "＜"],
    ["gcd(12,18)", 6],
    ["lcm(4,6,10)", 60],
    ["sqrt(3^2+4^2)", 5],
    ["mod(-3,5)", 2],
  ])("%s", (source, expected) => expect(evaluate(source)).toEqual(expected));

  it.each(["3+", "3 4", "process.exit(1)", "constructor(1)", "1/0"])("看不懂就報錯：%s", (source) => {
    expect(() => evaluate(source)).toThrow();
  });

  it.each<[string, number | null]>([
    ["8 顆", 8],
    ["第 5 個", 5],
    ["3 點半", 3.5],
    ["1又1/2 公升", 1.5],
    ["2/3", 2 / 3],
    ["−4", -4],
    ["5＋7", 12],
    ["5 月 9 日", null],
    ["3 個十 5 個一", null],
    ["襪子", null],
  ])("選項「%s」的數值", (option, expected) => {
    const value = valueOf(option);
    if (expected === null) expect(value).toBeNull();
    else expect(value).toBeCloseTo(expected);
  });
});
