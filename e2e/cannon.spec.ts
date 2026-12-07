import { expect, test, type Page } from "@playwright/test";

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
      // 不給 WebGL：CPU 畫 3D 會拖慢倒數、讓測試不穩；3D 演出歸實機檢查（docs/testing.md）
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        return type.startsWith("webgl") ? null : Reflect.apply(getContext, this, [type, ...rest]);
      } as typeof getContext;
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
  await page.goto("/quiz/cannon", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "開始使用", exact: true }).click();
}

const pick = (page: Page, team: "紅隊" | "藍隊", choice: string) =>
  page.getByRole("button", { name: `${team}選 ${choice}`, exact: true }).click();

test("題庫不足六題時不能開始", async ({ page }) => {
  await seed(page, 5);
  await page.getByRole("button", { name: "下一步", exact: true }).click();
  await page.getByRole("button", { name: "下一步", exact: true }).click();
  await expect(page.getByText("這份題庫只有 5 題選擇或是非題，至少要 6 題")).toBeVisible();
  await expect(page.getByRole("button", { name: "開始比賽", exact: true })).toBeDisabled();
});

test("選耐久、兩隊準備、作答扣愛心、結束看結果、再玩一次", async ({ page }) => {
  await seed(page, 12);
  await page.getByRole("button", { name: "下一步", exact: true }).click();
  await page.getByRole("radio", { name: "5", exact: true }).click();
  await page.getByRole("button", { name: "下一步", exact: true }).click();
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();
  await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();
  await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();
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

  await page.getByRole("button", { name: "結束本局", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "結束本局", exact: true }).click();
  await expect(page.locator('[data-quest-result="red"]')).toHaveText("紅隊 獲勝！");
  await page.getByRole("button", { name: "再玩一次", exact: true }).click();
  await expect(page.getByRole("img", { name: "藍隊城堡耐久 5 / 5" })).toBeVisible();
});
