import { expect, test } from "@playwright/test";
import { openSetup } from "./open-setup";

// 哪一站有開關由 lib/zhuyin.test.ts 保護；這裡只顧真的要瀏覽器的：字型載入、套用範圍、失敗重試
test("注音實際載入、遊戲套用、重整保留並按單元獨立記憶", async ({ page }) => {
  test.setTimeout(120_000);
  await openSetup(page, "/coin/equivalent");
  const toggle = page.getByRole("switch", { name: "顯示注音", exact: true });
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect.poll(() => toggle.evaluate((el) => getComputedStyle(el).fontFamily)).not.toContain("Bpmf Zihi Sans");
  await expect.poll(() => page.evaluate(() => document.fonts.check('24px "Bpmf Zihi Sans"', "學習國語"))).toBe(true);
  await page.getByRole("dialog").getByRole("button", { name: "開始練習", exact: true }).click();
  await expect.poll(() => page.getByRole("heading", { name: "請挑選相同價值的硬幣或鈔票" }).evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Bpmf Zihi Sans");
  await expect.poll(() => page.getByRole("button", { name: "確定", exact: true }).evaluate((el) => getComputedStyle(el).fontFamily)).not.toContain("Bpmf Zihi Sans");
  await page.reload();
  await page.getByRole("dialog").waitFor();
  await expect(toggle).toBeChecked();
  await openSetup(page, "/coin/value");
  await expect(toggle).not.toBeChecked();
  await expect.poll(() => page.locator("body").evaluate((el) => getComputedStyle(el).fontFamily)).not.toContain("Bpmf Zihi Sans");
  await openSetup(page, "/coin/equivalent");
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
});

test("問答遊戲只有題目與作答選項顯示注音", async ({ page }) => {
  test.setTimeout(120_000);
  // 唸完題目才開放作答；這裡不測朗讀，先關掉
  await page.addInitScript(() => localStorage.setItem("question-speech", JSON.stringify({ state: { reading: false }, version: 0 })));
  await page.goto("/ultimate-password");
  await page.getByRole("button", { name: "輔助", exact: true }).click();
  await page.getByRole("switch", { name: "顯示注音", exact: true }).click();
  await expect(page.getByRole("switch", { name: "顯示注音", exact: true })).toBeChecked();
  await page.getByRole("button", { name: "開始遊戲", exact: true }).click();
  await expect.poll(() => page.locator("#game-stage section h2").first().evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Bpmf Zihi Sans");
  const answers = page.locator("#game-stage button .zhuyin-text");
  await expect(answers.first()).toBeVisible();
  for (const answer of await answers.all()) {
    expect(await answer.evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Bpmf Zihi Sans");
  }
  await expect.poll(() => page.getByRole("button", { name: "設定", exact: true }).evaluate((el) => getComputedStyle(el).fontFamily)).not.toContain("Bpmf Zihi Sans");
});

test("字型下載失敗保留一般字體，老師可重試", async ({ page }) => {
  await page.route("**/BpmfZihiSans-*.woff2", (route) => route.abort());
  await openSetup(page, "/coin/equivalent");
  const toggle = page.getByRole("switch", { name: "顯示注音", exact: true });
  await toggle.click();
  await expect(page.getByRole("alert").filter({ hasText: "注音字型載入失敗" })).toBeVisible();
  await expect(toggle).not.toBeChecked();
  await expect(toggle).toBeEnabled();
  await page.unroute("**/BpmfZihiSans-*.woff2");
  await toggle.click();
  await expect(toggle).toBeChecked();
});
