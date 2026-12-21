import { expect, test } from "@playwright/test";

// 首頁自己的引擎（/home-lite，實驗中）：開場的靜態圖只給 3D 起不來的瀏覽器，一般瀏覽器不下載
const CORNER = /\/images\/home\/corner(-tall)?\.webp/;

test("一般瀏覽器：開場 3D 畫出來，不下載開場靜態圖", async ({ page }) => {
  const stills: string[] = [];
  page.on("request", (request) => CORNER.test(request.url()) && stills.push(request.url()));
  await page.goto("/home-lite");
  await page.waitForFunction(() => (window as Window & { __engines?: Record<string, { drawn: boolean }> }).__engines?.home?.drawn, null, { timeout: 30_000 });
  await expect(page.locator("html[data-home-still]")).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  expect(stills).toEqual([]);
});

test("拿不到 OffscreenCanvas（舊瀏覽器）：放開場靜態圖", async ({ page }) => {
  await page.addInitScript(() => {
    delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).transferControlToOffscreen;
  });
  const still = page.waitForResponse(CORNER);
  await page.goto("/home-lite");
  await expect(page.locator("html[data-home-still]")).toHaveCount(1);
  expect((await still).ok()).toBe(true);
  const image = await page.locator(".home-open").evaluate((el) => getComputedStyle(el, "::after").backgroundImage);
  expect(image).toMatch(/corner/);
});
