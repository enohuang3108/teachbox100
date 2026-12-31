import { expect, it } from "vitest";
import { bankCodeFrom, isAuthorName, NO_NAME } from "./bank-code";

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

it("共享題庫作者只收文字、數字與常見標點；空的代表不留", () => {
  for (const ok of ["", "阿明老師", "字".repeat(20), NO_NAME, "Ms. O'Brien", "ㄚ明（三年二班）", "🍎老師！", "José", "Nguyễn", "Lǚ Měi", "Ａｍｙ", "Panay ’Aki"]) expect(isAuthorName(ok), ok).toBe(true);
  for (const bad of ["a@b.c", "字".repeat(21), " 阿明", "阿\u200b明", "阿\u202e明", "阿\n明", "阿\u2028明", "e\u0301\u0301\u0301", 1, null, { toString: () => "阿明" }]) expect(isAuthorName(bad), String(bad)).toBe(false);
});

it.each(["<img src=x>", "<b>阿明", "&lt;b", '"阿明', "`id`", "${1+1}", "{{7*7}}", "=1+1", "a; drop table", "a\\b", "a/b", "%00", "[x](y)"])("共享題庫作者不收標籤與程式碼：%s", (bad) => expect(isAuthorName(bad)).toBe(false));

it.each(["TeachBox100", "teach box", "ＴｅａｃｈＢｏｘ", "Teach-B0x 官方", "T\u0435achBox100", "Téachbox", "TeachB〇x100", "TeachBøx", "ŧeacħbox", "Te\u0251chBox", "\u1d1beachBox", "TeachBo\u03c7"])("不能冒充官方題庫：%s", (bad) => expect(isAuthorName(bad)).toBe(false));
