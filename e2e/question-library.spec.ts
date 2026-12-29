import { expect, test } from "@playwright/test";
import { fillFirst } from "./new-bank";
import { openSetup } from "./open-setup";

const title = "QA共用題庫";

async function openBank(page: import("@playwright/test").Page, path: string) {
  await openSetup(page, path, /^開始(使用|遊戲)$/);
  await expect(page.getByRole("radiogroup", { name: "題庫", exact: true })).toBeVisible();
}

test("瀏覽器建立題庫後七個遊戲共用，取消編輯與取消刪除不改資料", async ({ page }) => {
  test.slow();
  await openBank(page, "/quiz/territory");
  await page.getByRole("button", { name: "在瀏覽器出題", exact: true }).click();
  const editor = page.getByRole("dialog", { name: /^(新增|編輯)題庫$/ });
  await expect(editor).toHaveAccessibleName("新增題庫");
  await editor.getByRole("textbox", { name: /^題庫名稱/ }).fill(title);
  // 範例只是灰字，不會被存進去
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  await expect(editor.getByRole("alert")).toHaveText("題目還沒填");
  await fillFirst(editor);
  // 按到視窗外、Esc、取消都先問，不會一碰就全部不見
  const discard = page.getByRole("dialog", { name: "還沒儲存，要放棄嗎？" });
  for (const leave of [() => page.mouse.click(5, 5), () => page.keyboard.press("Escape"), () => editor.getByRole("button", { name: "取消", exact: true }).click()]) {
    await leave();
    await discard.getByRole("button", { name: "繼續編輯" }).click();
    await expect(editor.getByRole("textbox", { name: "第 1 題題目", exact: true })).toHaveValue("臺灣最高的山是？");
  }
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  const library = page.getByRole("radiogroup", { name: "題庫", exact: true });
  await expect(library.getByRole("radio", { name: title })).toBeChecked();

  for (const path of ["/quiz/morris", "/quiz/quest", "/quiz/cannon", "/ultimate-password", "/monopoly", "/rail-rush"]) {
    await openBank(page, path);
    await expect(library.getByRole("radio", { name: title })).toBeVisible();
    await expect(library.getByRole("radio", { name: "示範題庫" })).toBeChecked();
    await page.getByRole("button", { name: `編輯${title}`, exact: true }).click();
    await editor.getByRole("textbox", { name: "第 1 題題目", exact: true }).fill("取消後不可留下這句");
    await editor.getByRole("button", { name: "刪除這份題庫", exact: true }).click();
    await expect(editor.getByRole("button", { name: "再按一次確定刪除", exact: true })).toBeVisible();
    await editor.getByRole("button", { name: "取消", exact: true }).click();
    await discard.getByRole("button", { name: "放棄" }).click();
    await page.getByRole("button", { name: `編輯${title}`, exact: true }).click();
    await expect(editor.getByRole("textbox", { name: "第 1 題題目", exact: true })).toHaveValue("臺灣最高的山是？");
    await editor.getByRole("button", { name: "取消", exact: true }).click();
  }
  await openBank(page, "/quiz/territory");
  await expect(library.getByRole("radio", { name: title })).toBeChecked();
});

test("題庫編輯器擋空名稱、全不選及空題目；不執行輸入的 HTML", async ({ page }) => {
  test.slow();
  await openBank(page, "/quiz/territory");
  await page.getByRole("button", { name: "在瀏覽器出題", exact: true }).click();
  const editor = page.getByRole("dialog", { name: /^(新增|編輯)題庫$/ });
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  await expect(editor.getByText("題庫名稱還沒填", { exact: true })).toBeVisible();
  await editor.getByRole("textbox", { name: /^題庫名稱/ }).fill(title);
  await editor.getByRole("checkbox", { name: "全選", exact: true }).click();
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  await expect(editor.getByText("至少勾選一題", { exact: true })).toBeVisible();
  await editor.getByRole("checkbox", { name: "全選", exact: true }).click();
  await editor.getByRole("textbox", { name: "第 1 題題目", exact: true }).fill("");
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  await expect(editor.getByRole("alert")).toHaveText("題目還沒填");
  const payload = '<img src=x onerror="window.__qaXss=1">';
  await fillFirst(editor, payload);
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  await page.getByRole("button", { name: `編輯${title}`, exact: true }).click();
  await expect(editor.getByRole("textbox", { name: "第 1 題題目", exact: true })).toHaveValue(payload);
  await editor.getByRole("button", { name: "取消", exact: true }).click();
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();
  await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();
  await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();
  await expect(page.locator("#game-stage").getByText(payload)).toHaveCount(2); // 同一題兩隊的框都顯示，照原文
  await expect(page.locator('#game-stage img[src="x"]')).toHaveCount(0);
  expect(await page.evaluate(() => (window as Window & { __qaXss?: number }).__qaXss)).toBeUndefined();
});

test("題庫很多時按匯入，設定卡不會被往上推、分頁還在", async ({ page }) => {
  await page.addInitScript(() => {
    const banks = Array.from({ length: 10 }, (_, i) => ({ id: `b${i}`, title: `題庫${i}`, questions: [{ id: "q", type: "boolean", text: "題目", answer: "是" }], off: [], updatedAt: 1 }));
    localStorage.setItem("question-banks", JSON.stringify({ state: { banks }, version: 0 }));
  });
  await openBank(page, "/quiz/territory");
  const tab = page.getByRole("button", { name: "題庫", exact: true });
  const before = (await tab.boundingBox())!.y;
  // 直接對輸入框 focus() 不會捲動，要像老師一樣用 Tab 走到才重現得出來。
  await page.getByRole("button", { name: "編輯題庫9", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(page.locator('input[type="file"]')).toBeFocused();
  await page.waitForTimeout(300);
  expect((await tab.boundingBox())!.y).toBe(before);
});
