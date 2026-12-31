import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// 設定頁在程式接手以前就要排好：標題靠舞台底部定位，舞台沒有高度的話標題會在畫面外，等程式跑完才跳回來
// （Lighthouse 量到畫面跳動 0.187）。擋掉頁面的程式，看只有 HTML 時的樣子
const PATHS = [...readFileSync("app/pages.config.ts", "utf8").matchAll(/path: "(\/[^"]+)"/g)].map((m) => m[1]);

test("程式還沒到，設定頁左下角的標題就在畫面裡", async ({ page }) => {
  test.setTimeout(180_000); // 全部單元頁走一遍，dev 冷啟動每頁都要編譯
  await page.setViewportSize({ width: 1350, height: 940 });
  await page.route("**/_next/static/chunks/**", (route) => route.abort());
  const outside: string[] = [];
  let checked = 0;
  for (const path of new Set(PATHS)) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const title = page.getByTestId("setup-title");
    if (!(await title.count())) continue; // 分類頁、認識新臺幣沒有這塊標題
    checked++;
    // 直接開網址時頁面會先收著（最多 80 毫秒）
    await expect.poll(async () => (await title.boundingBox())?.height ?? 0).toBeGreaterThan(0);
    const box = (await title.boundingBox())!;
    if (Math.abs(box.y + box.height - 940) > 1) outside.push(`${path} 底邊在 ${box.y + box.height}`);
  }
  expect(checked).toBeGreaterThan(10);
  expect(outside).toEqual([]);
});
