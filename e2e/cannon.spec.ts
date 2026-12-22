import { expect, test, type Page } from "@playwright/test";
import { isLitePath, openSetup } from "./open-setup";

// 扣血、強化彈、冷卻、勝負都在 lib/cannon/game.test.ts；這裡只測畫面有沒有接上
const bank = (length: number) =>
  Array.from({ length }, (_, index) => ({
    id: `cannon-${index}`,
    type: "choice",
    text: `測試題目 ${index + 1}`,
    options: ["正確", "錯誤"],
    answer: "正確",
    explanation: `解析 ${index + 1}`,
    difficulty: "easy",
  }));

async function seed(page: Page, questions: number) {
  await page.addInitScript(
    ({ questions }) => {
      localStorage.setItem(
        "question-banks",
        JSON.stringify({
          state: { banks: [{ id: "cannon-bank", title: "砲台測試", questions, off: [], updatedAt: 1 }] },
          version: 0,
        }),
      );
      localStorage.setItem(
        "cannon-game",
        JSON.stringify({
          state: { bankId: "cannon-bank", cap: "hard", durability: 8, names: ["紅隊", "藍隊"], sound: false },
          version: 0,
        }),
      );
    },
    { questions: bank(questions) },
  );
  // CANNON_PATH=/quiz/cannon-lite：同一套測試跑自己引擎的版本（實驗）
  const path = process.env.CANNON_PATH ?? "/quiz/cannon";
  await openSetup(page, path);
  // 自己引擎的版本：確定 worker 真的畫了，不是退回沒有場景
  if (isLitePath(path)) await expect.poll(() => page.evaluate(() => (window as { __engines?: Record<string, { drawn: boolean }> }).__engines?.cannon?.drawn ?? false)).toBe(true);
}

const tab = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const pick = (page: Page, team: "紅隊" | "藍隊", choice: string) =>
  page.getByRole("button", { name: `${team}選 ${choice}`, exact: true }).click();

test("選耐久、兩隊準備、作答扣愛心、結束看結果、再玩一次", async ({ page }) => {
  await seed(page, 12);
  await tab(page, "遊戲設定");
  await page.getByRole("radio", { name: "5", exact: true }).click();
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();
  await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();
  await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();

  const controls = page.locator("#game-stage > header");
  await controls.getByRole("button", { name: "暫停", exact: true }).click();
  const countdown = page.locator('section[aria-label="兩隊的城堡"]').getByText(/^[1-3]$/);
  const remaining = await countdown.textContent();
  await page.waitForTimeout(1200);
  await expect(countdown).toHaveText(remaining!);
  await tab(page, "繼續遊戲");
  await expect(page.getByRole("button", { name: "紅隊選 正確", exact: true })).toBeEnabled({ timeout: 10_000 });

  // 按下還不算，滑出去放開就取消，在按鈕上放開才作答
  const red = page.getByRole("button", { name: "紅隊選 正確", exact: true });
  await red.hover();
  await page.mouse.down();
  await expect(red).toHaveAttribute("data-pressed");
  await expect(red).toBeEnabled();
  await page.mouse.move(2, 2);
  await page.mouse.up();
  await expect(red).toBeEnabled();
  await pick(page, "紅隊", "正確");
  await expect(page.getByRole("img", { name: "藍隊城堡耐久 4 / 5" })).toBeVisible();
  await pick(page, "藍隊", "錯誤");
  await expect(page.locator('[data-cannon-lane="blue"]')).toContainText("砲台卡住了");
  await expect(page.getByRole("img", { name: "紅隊城堡耐久 5 / 5" })).toBeVisible();

  const exit = controls.getByRole("button", { name: "離開", exact: true });
  await exit.click();
  const confirmation = page.getByRole("dialog", { name: "要離開這一局嗎？" });
  await confirmation.getByRole("button", { name: "直接結算", exact: true }).click();
  await expect(page.locator('[data-quest-result="red"]')).toHaveText("紅隊 獲勝！");
  await page.getByRole("button", { name: "再玩一次", exact: true }).click();
  await expect(page.getByRole("img", { name: "藍隊城堡耐久 5 / 5" })).toBeVisible();

  await exit.click();
  await confirmation.getByRole("button", { name: "離開", exact: true }).click();
  await expect(page.getByRole("button", { name: "開始比賽", exact: true })).toBeVisible();
});

test("比賽中改設定：只改輔助接著玩，改規則要重新開始，反悔就回到原本那一局", async ({ page }) => {
  await seed(page, 12);
  await tab(page, "開始比賽");
  await tab(page, "紅隊準備好了");
  await tab(page, "藍隊準備好了");
  await expect(page.getByRole("button", { name: "紅隊選 正確", exact: true })).toBeEnabled({ timeout: 10_000 });
  await pick(page, "紅隊", "正確");
  const blue = page.getByRole("img", { name: /^藍隊城堡耐久/ });
  await expect(blue).toHaveAccessibleName("藍隊城堡耐久 7 / 8");

  await tab(page, "設定");
  await tab(page, "輔助");
  await page.getByRole("switch", { name: "顯示注音" }).click();
  await tab(page, "繼續比賽");
  await expect(page.getByRole("dialog", { name: "城堡戰設定" })).toBeHidden();
  await expect(blue).toHaveAccessibleName("藍隊城堡耐久 7 / 8");

  await tab(page, "設定");
  await tab(page, "遊戲設定");
  await page.getByRole("radio", { name: "5", exact: true }).click();
  await tab(page, "不改了，繼續");
  await expect(blue).toHaveAccessibleName("藍隊城堡耐久 7 / 8");

  await tab(page, "設定");
  await tab(page, "遊戲設定");
  await expect(page.getByRole("radio", { name: "8", exact: true })).toBeChecked();
  await page.getByRole("radio", { name: "5", exact: true }).click();
  await page.getByRole("dialog", { name: "城堡戰設定" }).getByRole("button", { name: "重新開始", exact: true }).click();
  await expect(blue).toHaveAccessibleName("藍隊城堡耐久 5 / 5");
  await expect(page.getByRole("button", { name: "紅隊準備好了", exact: true })).toBeVisible();

  await tab(page, "紅隊準備好了");
  await page.locator("#game-stage > header").getByRole("button", { name: "重新開始", exact: true }).click();
  await page.getByRole("dialog", { name: "要重新開始嗎？" }).getByRole("button", { name: "重新開始", exact: true }).click();
  await expect(page.getByRole("button", { name: "紅隊準備好了", exact: true })).toBeEnabled();
});
