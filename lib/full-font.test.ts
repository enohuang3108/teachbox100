import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("完整字型的切片清單跟安裝的套件一致（升級後要重跑 scripts/full-font.mjs）", () => {
  const css = readFileSync("node_modules/@fontsource-variable/chiron-goround-tc/index.css", "utf8");
  const list = readFileSync("lib/generated/full-font.ts", "utf8");
  const ranges = [...css.matchAll(/unicode-range: ([^;]+);/g)].map((m) => m[1]);
  expect([...list.matchAll(/\.href, "([^"]+)"\]/g)].map((m) => m[1])).toEqual(ranges);
});
