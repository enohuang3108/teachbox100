import { expect, test } from "@playwright/test";

test("離線頁：還沒連上按再試一次會留在原地說明，連上了自己打開", async ({ page, context }) => {
  await page.goto("/offline");
  await expect(page.getByRole("heading", { name: "目前沒有網路" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await page.getByRole("button", { name: "再試一次" }).click();
  await expect(page.getByText("還是連不上")).toBeVisible();
  await expect(page).toHaveURL(/\/offline$/);
  await context.setOffline(false);
  await expect(page).toHaveURL(/\/$/);
});

test("整頁壞掉時說明原因、能重新載入", async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("fixed")) return;
    // 第一次打開讓設定頁一掛上就丟錯
    window.ResizeObserver = class { constructor() { throw new Error("測試用"); } } as unknown as typeof ResizeObserver;
  });
  await page.goto("/quiz/territory");
  await expect(page.getByRole("heading", { name: "頁面沒有載入完整" })).toBeVisible();
  await page.evaluate(() => sessionStorage.setItem("fixed", "1"));
  await page.getByRole("button", { name: "重新載入" }).click();
  await expect(page.getByRole("button", { name: "題庫", exact: true })).toBeVisible();
});

test("網路斷掉再連上，玩到一半的頁面不會自己重新整理", async ({ page, context }) => {
  await page.goto("/timer");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => Object.assign(window, { stayed: true }));
  await context.setOffline(true);
  await context.setOffline(false);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as Window & { stayed?: boolean }).stayed)).toBe(true);
});
