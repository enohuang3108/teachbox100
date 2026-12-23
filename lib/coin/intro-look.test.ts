import { THEMES } from "@/components/home/islands/themes";
import { plateText } from "@/components/coin-intro/plate";
import { introLayout } from "@/components/coin-intro/layout";
import { SEASONS } from "@/components/coin-intro/look";
import { MONEY } from "@/components/coin/money-size";
import { UNIT_CHARS } from "@/components/templates/generated/unit-font";
import { expect, test } from "vitest";

const themes = THEMES as Record<string, { palette: Record<string, string>; shade: number[]; people: Record<string, string> }>;

// 自己的引擎不能引入 three.js，六套配色是抄過去的；首頁改了顏色這裡會紅
test("認識新臺幣的六套配色跟首頁一樣", () => {
  expect(Object.keys(SEASONS).sort()).toEqual(Object.keys(themes).sort());
  for (const [key, season] of Object.entries(SEASONS)) {
    const { palette, shade, people } = themes[key];
    expect({ key, navy: season.navy, shade: season.shade }).toEqual({ key, navy: palette["#3f6fc4"] ?? "#3f6fc4", shade });
    expect({ key, people }).toEqual({ key, people: expect.objectContaining(season.people) });
  }
});

test("直的橫的都擺得下九種面額，每一種都有自己的燈與按鈕", () => {
  const values = Object.keys(MONEY).map(Number).sort((a, b) => a - b);
  for (const tall of [false, true]) {
    const { bills, stands, pieces, boxes } = introLayout(tall);
    expect([...stands, ...bills].sort((a, b) => a - b)).toEqual(values);
    expect(pieces.map((p) => p.value).sort((a, b) => a - b)).toEqual(values);
    expect(boxes).toHaveLength(values.length);
  }
});

// worker 裡只有單元小字型，缺字會換成系統字；英數標點一定在，UNIT_CHARS 只列其餘的
test("牌子上的字小字型都有", () => {
  const covered = new Set<string>(UNIT_CHARS), text = Object.keys(MONEY).map((value) => plateText(Number(value))).join("");
  expect(text).toContain("元");
  expect([...text].filter((char) => char > "~" && !covered.has(char))).toEqual([]);
});
