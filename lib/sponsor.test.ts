import { LAYOUT } from "@/components/sponsor/generated/layout";
import { amountOf, cleanName, CUP_OPTIONS, lookOf, NAME_MAX, parseCups } from "@/lib/sponsor";
import { describe, expect, it } from "vitest";

describe("贊助杯數", () => {
  it("只認得畫面上那幾種杯數", () => {
    expect(CUP_OPTIONS.map(parseCups)).toEqual([...CUP_OPTIONS]);
    for (const bad of [2, 0, -1, 999, 11, "3", undefined, null, [3], NaN]) expect(parseCups(bad)).toBeNull();
  });

  it("一杯 50 元", () => {
    expect(CUP_OPTIONS.map(amountOf)).toEqual([50, 150, 250, 500]);
  });

  it("火車上的位置夠放最多的那一種", () => {
    expect(LAYOUT.cups.length).toBeGreaterThanOrEqual(Math.max(...CUP_OPTIONS));
  });
});

describe("廣場上的小人", () => {
  it("同一筆訂單永遠是同一套衣服，而且圖裡真的有那一套", () => {
    for (const id of ["000000aaaaaaaaaaaaaaaaaa", "9145df86525c61b807cc93be", "ffffffffffffffffffffffff"]) {
      expect(lookOf(id)).toBe(lookOf(id));
      expect(lookOf(id)).toBeGreaterThanOrEqual(0);
      expect(lookOf(id)).toBeLessThan(LAYOUT.man.looks);
    }
  });
});

describe("公開的名字", () => {
  it("一般的名字原樣留著，前後與中間多的空白收掉", () => {
    expect(cleanName("三年二班林老師")).toBe("三年二班林老師");
    expect(cleanName("  Eno \n  Huang ")).toBe("Eno Huang");
  });

  it("太長就截斷，不會把 emoji 切成半個", () => {
    expect(Array.from(cleanName("好".repeat(50)))).toHaveLength(NAME_MAX);
    expect(cleanName("🐑".repeat(50))).toBe("🐑".repeat(NAME_MAX));
  });

  it("拿掉看不見與會反轉文字方向的字元，疊很多層的符號最多留兩層", () => {
    expect(cleanName("小\u200b明\u202e\u0000")).toBe("小明");
    expect(cleanName(`x${"\u0336".repeat(40)}y`)).toBe("x\u0336\u0336y");
  });

  it("不是文字就當沒留", () => {
    for (const bad of [undefined, null, 1, {}, ["a"], "   ", "\u200b"]) expect(cleanName(bad)).toBe("");
  });
});
