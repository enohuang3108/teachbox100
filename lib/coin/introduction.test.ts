import { expect, test } from "vitest";
import { exchanges } from "./introduction";

test("可以換成：剛好換得完、每種最多 20 個、數量少的在前", () => {
  const read = (value: number) => exchanges(value).map((swap) => `${swap.count}×${swap.value}`);
  expect(read(1)).toEqual([]);
  expect(read(5)).toEqual(["5×1"]);
  expect(read(50)).toEqual(["5×10", "10×5"]);
  // 200 元換不完 500 元，不列
  expect(read(500)).toEqual(["5×100", "10×50"]);
  expect(read(2000)).toEqual(["2×1000", "4×500", "10×200", "20×100"]);
});
