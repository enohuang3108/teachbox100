import { expect, test } from "@playwright/test";
import { openSetup } from "./open-setup";

test("填空題：編輯時插入空格，遊戲裡是方框，答完填入正確答案", async ({ page }) => {
  await page.route(/\/(?:ingest|monitoring)(?:\/|$|\?)/, (route) => route.fulfill({ status: 204 }));
  await openSetup(page, "/quiz/quest");
  await page.getByRole("button", { name: "在瀏覽器出題", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "新增題庫" });
  await editor.getByRole("textbox", { name: /^題庫名稱/ }).fill("填空測試");
  await editor.getByRole("combobox", { name: "第 1 題題型" }).selectOption("blank");
  const text = editor.getByRole("textbox", { name: "第 1 題題目", exact: true });
  await text.fill("祝大家年快樂！");
  for (const [i, option] of ["新", "心", "欣", "辛"].entries()) await editor.getByRole("textbox", { name: `第 1 題選項 ${"ABCD"[i]}` }).fill(option);

  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  await expect(editor.getByRole("alert")).toContainText("要有空格");
  await text.evaluate((el: HTMLInputElement) => el.setSelectionRange(3, 3));
  await editor.getByRole("button", { name: "第 1 題插入空格" }).click();
  await expect(text).toHaveValue("祝大家＿＿年快樂！");
  await expect(editor.locator('[data-blank="empty"]')).toHaveCount(1);
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  await expect(page.getByRole("radio", { name: "填空測試" })).toBeChecked();
});

test("填空題：答題時空格是方框，答錯也填入正確答案", async ({ page }) => {
  await page.addInitScript(() => {
    const questions = Array.from({ length: 6 }, (_, i) => ({ id: `b${i}`, type: "blank", text: "祝大家＿＿年快樂！", options: ["新", "心", "欣", "辛"], answer: "新", difficulty: "easy" }));
    localStorage.setItem("question-banks", JSON.stringify({ state: { banks: [{ id: "blank", title: "填空", questions, off: [], updatedAt: 1 }] }, version: 0 }));
    localStorage.setItem("quest-game", JSON.stringify({ state: { bankId: "blank", cap: "hard", monsters: 3, hearts: 3, sound: false }, version: 2 }));
  });
  await openSetup(page, "/quiz/quest");
  await page.getByRole("button", { name: "開始闖關", exact: true }).click();
  await page.getByRole("button", { name: "開始挑戰", exact: true }).click();
  const card = page.getByRole("region", { name: "勇者題目" });
  await card.getByRole("button", { name: /疾風斬/ }).click();
  await expect(card.locator('[data-blank="empty"]')).toHaveCount(1);
  await card.getByRole("button", { name: "心", exact: true }).click();
  await expect(card.getByRole("heading")).toHaveText("祝大家新年快樂！");
});
