import { expect, test } from "@playwright/test";

test("腳本慢的時候先看得到標題，載入後設定卡才出現、按得了開始", async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.stack ?? error.message));
  await page.route("**/_next/static/**/*.js", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 4_000));
    await route.continue();
  });

  await page.goto("/timer", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const card = page.getByRole("dialog");
  await expect(card).toHaveCount(0);
  await card.getByRole("button", { name: "開始", exact: true }).click({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "暫停", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
