import { expect, it } from "vitest";
import { bankCodeFrom, isAuthorName } from "./bank-code";

it.each([
  ["K7M3QP", "K7M3QP"],
  [" k7m3qp ", "K7M3QP"],
  ["K7M 3QP", "K7M3QP"],
  ["https://teachbox100.com/b/K7M3QP", "K7M3QP"],
  ["b/k7m3qp/", "K7M3QP"],
  ["#bank=K7M3QP", "K7M3QP"],
  ["ZSBUQP", "258VQP"], // 看錯的字換回來
  ["K7M3Q", null],
  ["K7M3QPA", null],
  ["K7M3Q0", null], // 代碼裡沒有 0
  ["abcdEFGH", null], // 8 碼是遊戲連結
  ["https://teachbox100.com/s/abcdEF", null],
  ["", null],
])("%s → %s", (input, code) => expect(bankCodeFrom(input)).toBe(code));

it("顯示的名字不收 email、太長的與看不見的字；空的代表不留", () => {
  for (const ok of ["", "阿明老師", "字".repeat(20)]) expect(isAuthorName(ok)).toBe(true);
  for (const bad of ["a@b.c", "字".repeat(21), " 阿明", "阿\u200b明", 1, null]) expect(isAuthorName(bad)).toBe(false);
});
