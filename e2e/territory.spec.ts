import { isLitePath, openSetup } from "./open-setup";
import { expect, test } from "@playwright/test";

// TERRITORY_PATH=/quiz/territory-lite：同一套測試跑自己引擎的版本（實驗）
const TERRITORY_PATH = process.env.TERRITORY_PATH ?? "/quiz/territory";
const LITE = isLitePath(TERRITORY_PATH);

test("領地戰可選小場地與 5 秒倒數，兩隊準備後先看題再倒數", async ({ page }) => {
  test.slow(); // 5 秒倒數加上正式版資源載入，慢機器仍要等完整出題
  await page.route(/\/(?:ingest|monitoring)(?:\/|$|\?)/, (route) => route.fulfill({ status: 204 }));
  await page.addInitScript(() => Object.defineProperty(window, "speechSynthesis", { value: undefined }));
  await openSetup(page, TERRITORY_PATH);
  // 自己引擎的版本：確定畫的是 3D（不是退成平面棋盤），後面的決勝才是在測 worker 傳回來的「演完了」
  if (LITE) await expect.poll(() => page.evaluate(() => (window as { __engines?: Record<string, { drawn: boolean }> }).__engines?.territory?.drawn ?? false)).toBe(true);
  await page.getByRole("button", { name: "遊戲設定", exact: true }).click();

  await page.locator('[id="場地大小-small"]').click();
  await page.locator('[id="每題倒數-5"]').click();
  await expect(page.locator('[id="場地大小-small"]')).toBeChecked();
  await expect(page.locator('[id="每題倒數-5"]')).toBeChecked();
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();

  const board = page.locator("[data-territory-board]");
  await expect(board.getByText("READY?", { exact: true })).toBeVisible();
  // 測試關掉 WebGL，3D 島畫不出來時換成平面棋盤，格子才是一格一格的元素
  const grid = board.locator("[data-territory-cells] > div");
  if (LITE) await expect(grid).toHaveCount(0);
  else {
    await expect(grid.first()).toBeVisible({ timeout: 15_000 });
    const cells = await grid.count();
    expect(cells).toBeGreaterThanOrEqual(12);
    expect(cells).toBeLessThanOrEqual(15); // 小場地的目標是 12 格，排版最多補到 125%
  }
  await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();
  await expect(board.getByText("READY?", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();

  await expect(board.getByText("5", { exact: true })).toBeVisible();
  await expect(board.getByText("倒數後顯示選項", { exact: true })).toHaveCount(0);
  await expect(board.getByText("READY?", { exact: true })).toHaveCount(0);
  await expect(board.getByRole("button", { name: /藍隊選/ }).first()).toBeVisible({
    timeout: 15_000,
  });

  // 答對的那一題占下格子，直接結算就照格數分勝負；離開回到設定頁
  const blue = board.locator("[data-territory-lane=left]");
  await expect(blue.getByText(/^[123] 分題$/)).toBeVisible();
  const bar = page.locator("#game-stage > header");
  await blue.getByRole("button", { name: /藍隊選/ }).first().click();
  await expect(board.locator("[data-territory-lane]").getByText(/^目前 [2-4] 格$/)).toBeVisible();
  await bar.getByRole("button", { name: "離開", exact: true }).click();
  await page.getByRole("button", { name: "直接結算", exact: true }).click();
  // 3D 的決勝演約 8 秒，worker 說演完才出結果
  await expect(board.getByText(/隊 獲勝！/)).toBeVisible({ timeout: LITE ? 20_000 : 5_000 });
  await bar.getByRole("button", { name: "離開", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "離開", exact: true }).click();
  await expect(page.getByRole("button", { name: "開始比賽", exact: true })).toBeVisible();
});

test("自己引擎的版本拿不到 OffscreenCanvas（舊瀏覽器）：改用平面棋盤，照樣能玩完", async ({ page }) => {
  test.skip(!LITE, "只有用自己引擎的網址（TERRITORY_PATH=/quiz/territory-lite）才跑");
  await page.addInitScript(() => {
    delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).transferControlToOffscreen;
    Object.defineProperty(window, "speechSynthesis", { value: undefined });
  });
  await openSetup(page, TERRITORY_PATH);
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();
  const board = page.locator("[data-territory-board]");
  await expect(board.locator("[data-territory-cells] > div").first()).toBeVisible();
  await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();
  await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();
  await board.getByRole("button", { name: /藍隊選/ }).first().click({ timeout: 15_000 });
  await page.locator("#game-stage > header").getByRole("button", { name: "離開", exact: true }).click();
  await page.getByRole("button", { name: "直接結算", exact: true }).click();
  await expect(board.getByText(/隊 獲勝！/)).toBeVisible();
});
