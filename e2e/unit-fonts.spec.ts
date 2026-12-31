import { expect, test } from "@playwright/test";

// 完整字型一頁要抓 13–17 片、2–3.5 MB，學校電子白板的網路吃不消。單元頁的字都在 scripts/unit-fonts.py 做的兩個小檔裡，
// 3D 畫布上的字（大富翁地格、轉盤名單、一番賞獎項）也一樣。紅了就照 scripts/unit-fonts.py 開頭的說明重跑
const PAGES = ["/timer", "/quiz/cannon", "/monopoly", "/draw/wheel", "/draw/ichiban", "/memory", "/coin", "/my/lessons", "/my/banks", "/my/rosters", "/my/shared", "/my/settings", "/privacy"];

test("單元頁的字都在單元專用的小字型裡，不會去抓完整字型", async ({ browser }) => {
  // 一次開 7 頁，dev 冷啟動每頁都要編譯
  test.setTimeout(120_000);
  // service worker 會在頁面到齊後抓離線用的完整字型；擋掉它，只看這一頁自己要的
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  const slices: string[] = [];
  let first = 0;
  page.on("request", (request) => {
    if (/chiron-goround-tc/.test(request.url())) slices.push(`${page.url()} → ${request.url().split("/").pop()}`);
    if (/\/fonts\/unit\/first\.woff2/.test(request.url())) first++;
  });
  for (const path of PAGES) {
    await page.goto(path);
    await page.waitForLoadState("load");
    await page.evaluate(() => document.fonts.ready);
    // 3D 畫布寫字前才載字型，給它一點時間
    await page.waitForTimeout(1500);
  }
  expect(slices).toEqual([]);
  // 首屏的字在首屏字型裡（font-display: block，不 preload：見 components/templates/UnitFont.tsx）
  expect(first).toBeGreaterThan(0);
  await context.close();
});
