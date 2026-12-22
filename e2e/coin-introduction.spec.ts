import { expect, test } from "@playwright/test";
import { withoutWebGL } from "./without-webgl";

test("認識新臺幣一進來就看得到九種面額，每種都能翻面、看可以換成什麼", async ({ page }) => {
  await withoutWebGL(page); // 軟體算圖跑 3D 太慢；美術館的牆靠截圖驗收，說明卡兩邊共用
  await page.goto("/coin/introduction");
  await expect(page.getByRole("button", { name: "全螢幕" })).toBeVisible();

  for (const value of [1, 5, 10, 50, 100, 200, 500, 1000, 2000]) {
    await page.getByRole("button", { name: `${value} 元`, exact: true }).click();
    const dialog = page.getByRole("dialog", { name: `${value} 元介紹` });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: /^背面/ }).click();
    await expect(dialog.getByRole("button", { name: /^背面/ })).toHaveAttribute("aria-pressed", "true");
    await dialog.getByRole("button", { name: "關閉" }).click();
    await expect(dialog).toBeHidden();
  }
});

// 按鈕要跟著 3D 裡的錢擺好位置才按得到。正式版才量得出來：dev 的 StrictMode 會多掛一次 ref，把漏掉的補上
test("認識新臺幣的 3D 展場裡，錢一進來就按得到", async ({ page }) => {
  await page.goto("/coin/introduction");
  await expect(page.locator("canvas[data-drawn]")).toBeAttached({ timeout: 30_000 });
  await page.getByRole("button", { name: "50 元", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "50 元介紹" })).toBeVisible();
});

// 直的一排掛兩張、橫的掛三張，轉向時整間重蓋，按鈕要跟著新的位置
test("認識新臺幣在手機上直著、轉橫，錢都按得到", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/coin/introduction");
  await expect(page.locator("canvas[data-drawn]")).toBeAttached({ timeout: 30_000 });
  await page.getByRole("button", { name: "2000 元", exact: true }).click();
  await page.getByRole("dialog", { name: "2000 元介紹" }).getByRole("button", { name: "關閉" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator("canvas[data-drawn]")).toHaveCount(1, { timeout: 30_000 });
  await page.getByRole("button", { name: "100 元", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "100 元介紹" })).toBeVisible();
});
