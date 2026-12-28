import { describe, expect, it } from "vitest";
import { shareCodeFrom, shareRefFrom } from "./short-code";

describe("shareCodeFrom", () => {
  it.each([
    ["abcdEFGH", "abcdEFGH"],
    ["  s/abcdEFGH ", "abcdEFGH"],
    ["https://teachbox100.com/s/abcdEFGH", "abcdEFGH"],
    ["https://teachbox100.com/s/abcdEFGH/", "abcdEFGH"],
  ])("%s → %s，大小寫原樣", (input, code) => {
    expect(shareCodeFrom(input)).toBe(code);
  });

  it.each(["abcdEFG", "abcdEFGHi", "s/abcd-EFG", ""])("%s 不是代碼", (input) => {
    expect(shareCodeFrom(input)).toBeNull();
  });
});

it("從單元頁網址認出代碼，舊的完整連結不會認錯", () => {
  expect(shareRefFrom("#share=abcdEFGH")).toBe("abcdEFGH");
  for (const hash of ["", "#abcdEFGH", "#share=abc", "#setup=abcdEFGH"]) expect(shareRefFrom(hash)).toBeNull();
});
