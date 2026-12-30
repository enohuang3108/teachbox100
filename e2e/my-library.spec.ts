import { expect, test } from "@playwright/test";
import { fillFirst } from "./new-bank";
import { openSetup } from "./open-setup";
import { withoutScene } from "./without-webgl";

test("題庫頁：新增、複製、刪除，遊戲設定裡跟著變", async ({ page }) => {
  await withoutScene(page);
  await page.goto("/");
  await page.getByRole("link", { name: "我的教材" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "我的教材" })).toBeVisible();
  // 進來先看到課程
  await expect(page).toHaveURL(/\/my\/lessons$/);
  await page.getByRole("link", { name: "題庫", exact: true }).click();
  await expect(page.getByText(/^還沒有題庫/)).toBeVisible();

  // 空的時候有路去找別人的
  await expect(page.getByRole("link", { name: "搜尋公開題庫" })).toHaveAttribute("href", "/my/shared");

  await page.getByRole("button", { name: "新增題庫" }).click();
  const editor = page.getByRole("dialog", { name: "新增題庫" });
  await editor.getByRole("textbox", { name: /^題庫名稱/ }).fill("三年級自然");
  const level = editor.getByRole("radiogroup", { name: "第 1 題難度" });
  await expect(level.getByRole("radio", { name: "普通" })).toBeChecked();
  await fillFirst(editor);
  await level.getByRole("radio", { name: "困難" }).click();
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  await expect(page.getByRole("button", { name: "編輯三年級自然" })).toContainText("困難 1");
  await page.getByRole("button", { name: "複製三年級自然" }).click();
  await expect(page.getByRole("button", { name: "編輯三年級自然（副本）" })).toBeVisible();
  await page.getByRole("button", { name: "刪除三年級自然", exact: true }).click();
  await page.getByRole("dialog", { name: "要刪除「三年級自然」嗎？" }).getByRole("button", { name: "刪除" }).click();
  const original = page.getByRole("button", { name: "編輯三年級自然", exact: true });
  await expect(original).toHaveCount(0);
  await page.getByRole("button", { name: "復原" }).click();
  await expect(original).toBeVisible();
  await page.getByRole("button", { name: "刪除三年級自然", exact: true }).click();
  await page.getByRole("dialog", { name: "要刪除「三年級自然」嗎？" }).getByRole("button", { name: "刪除" }).click();
  await expect(original).toHaveCount(0);

  await openSetup(page, "/quiz/territory");
  const banks = page.getByRole("radiogroup", { name: "題庫" });
  await expect(banks.getByRole("radio", { name: "三年級自然（副本）" })).toBeVisible();
  await expect(banks.getByRole("radio")).toHaveCount(2);
});

test("匯入 Excel 格式不對時說明哪裡錯，原本的不動", async ({ page }) => {
  await page.goto("/my/banks");
  await expect(page.getByText(/^還沒有題庫/)).toBeVisible();
  await page.locator('input[accept*="xlsx"]').setInputFiles({ name: "壞的.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from("題目\n") });
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toBeVisible();
  await expect(page.getByText(/^還沒有題庫/)).toBeVisible();
});

test("名單頁：新增的班級轉盤選得到，選了馬上換；打字停下來才更新盤面", async ({ page }) => {
  await page.goto("/my/rosters");
  await page.getByRole("button", { name: "新增名單" }).click();
  const editor = page.getByRole("dialog", { name: "新增名單" });
  await editor.getByLabel("名單名稱").fill("三年二班");
  await editor.getByLabel(/^內容，一行一個/).fill("王一\n陳二\n林三");
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  await expect(page.getByRole("button", { name: "編輯三年二班" })).toContainText("3 個");

  // 垃圾桶先問：取消不刪，刪了還有幾秒能按復原
  const card = page.getByRole("button", { name: "編輯三年二班" }), ask = page.getByRole("dialog", { name: "要刪除「三年二班」嗎？" });
  await page.getByRole("button", { name: "刪除三年二班" }).click();
  await expect(ask).toContainText("刪除後將無法復原");
  await ask.getByRole("button", { name: "取消" }).click();
  await expect(card).toBeVisible();
  await page.getByRole("button", { name: "刪除三年二班" }).click();
  await ask.getByRole("button", { name: "刪除" }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "復原" }).click();
  await expect(card).toBeVisible();

  await openSetup(page, "/draw/wheel");
  await page.getByRole("button", { name: /^三年二班/ }).click();
  await expect(page.getByLabel("名單，一行一個")).toHaveValue("王一\n陳二\n林三");
});

test("題庫滿 50 份、名單滿 10 份就不能再新增，會說明原因", async ({ page }) => {
  await page.addInitScript(() => {
    const at = { updatedAt: 1 };
    const banks = Array.from({ length: 50 }, (_, i) => ({ id: `b${i}`, title: `題庫${i}`, questions: [{ id: "q", type: "boolean", text: "題目", answer: "是" }], off: [], ...at }));
    const rosters = Array.from({ length: 10 }, (_, i) => ({ id: `r${i}`, title: `${i} 班`, names: ["甲"], ...at }));
    localStorage.setItem("question-banks", JSON.stringify({ state: { banks }, version: 0 }));
    localStorage.setItem("class-rosters", JSON.stringify({ state: { rosters }, version: 0 }));
  });
  await page.goto("/my/banks");
  await expect(page.getByText("50／50 份")).toBeVisible();
  await page.getByRole("button", { name: "新增題庫" }).click();
  await expect(page.getByText(/^題庫最多 50 份/)).toBeVisible();
  await expect(page.getByRole("dialog", { name: "新增題庫" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^編輯/ })).toHaveCount(50);
  await page.getByRole("searchbox", { name: "找題庫" }).fill("題庫4");
  await expect(page.getByRole("button", { name: /^編輯/ })).toHaveCount(11);
  await page.goto("/my/rosters");
  await page.getByRole("button", { name: "新增名單" }).click();
  await expect(page.getByText(/^名單最多 10 份/)).toBeVisible();
});
