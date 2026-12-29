import type { Locator } from "@playwright/test";

/** 新增題庫是空白的：第一題填成選擇題 */
export async function fillFirst(editor: Locator, text = "臺灣最高的山是？") {
  await editor.getByRole("textbox", { name: "第 1 題題目", exact: true }).fill(text);
  await editor.getByRole("textbox", { name: "第 1 題選項 A" }).fill("玉山");
  await editor.getByRole("textbox", { name: "第 1 題選項 B" }).fill("雪山");
}
