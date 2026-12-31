import { expect, test } from "vitest";
import { seasonOf } from "@/components/home/theme";

test("沒選過配色時依月份換四季", () => {
  expect([12, 1, 2, 3, 5, 6, 8, 9, 11].map(seasonOf)).toEqual([
    "winter", "winter", "winter", "spring", "spring", "summer", "summer", "autumn", "autumn",
  ]);
});
