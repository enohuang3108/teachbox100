import { expect, test, type Page } from "@playwright/test";
import { SETUP_PAGES, openSetup } from "./open-setup";
import { withoutScene, withoutWebGL } from "./without-webgl";

import { hubs, pages } from "../app/pages.config";

/**
 * 靜態頁的視覺回歸：首頁、兩個分類頁，以及每個單元的設定頁（計時器與計分板另有介紹頁；認識新臺幣沒有設定，拍整頁）。
 *
 * 只收純 DOM/CSS 的畫面。遊戲本體（轉盤、扭蛋機、一番賞、大富翁）由 canvas 與
 * requestAnimationFrame 驅動，`animations: "disabled"` 關不掉，截圖不可能穩定，
 * 一律不進來 —— 它們的行為由既有的 e2e 與單元測試保護。
 *
 * 這批測試保護的是跨單元的版型一致：麵包屑、大標、說明段落、FAQ 與設定站的排版
 * 在 21 個單元之間長得一樣，桌機與手機都讀得完。
 */

/** 開始鈕的文字（設定卡或介紹頁上那顆）；沒寫 `start` 就不檢查。`setup` 指有沒有設定卡。 */
const UNITS: Record<string, { start?: string; setup: boolean }> = {
  // 沒有題目，一進來就能點，沒有設定站
  "coin-introduction": { setup: false },
  timer: { start: "開始使用", setup: true },
  noise: { start: "噓", setup: true },

  "coin-equivalent": { start: "開始練習", setup: true },
  "coin-value": { start: "開始練習", setup: true },
  "coin-pay": { start: "開始練習", setup: true },
  "coin-buy": { start: "開始練習", setup: true },
  "coin-change": { start: "開始練習", setup: true },
  "clock-current-time": { start: "開始練習", setup: true },
  wheel: { setup: true },
  gacha: { setup: true },
  ichiban: { setup: true },
  monopoly: { start: "開始遊戲", setup: true },
  scoreboard: { start: "開始使用", setup: true },
  multiplication: { start: "開始練習", setup: true },
  // 設定頁就是單元頁，沒有介紹頁；拿掉 WebGL 拍整頁
  "quiz-morris": { start: "開始比賽", setup: true },
  memory: { start: "開始遊戲", setup: true },
  "ultimate-password": { start: "開始遊戲", setup: true },
  "quiz-quest": { start: "開始闖關", setup: true },
  "quiz-territory": { start: "開始比賽", setup: true },
  "quiz-cannon": { start: "開始比賽", setup: true },
  "rail-rush": { start: "開始遊戲", setup: true },
  ladder: { setup: true },
  dice: { setup: true },
};

// 新增單元卻沒補上面這張表，就不會有基準線 —— 在這裡擋下來，而不是悄悄少拍一張
test("這支 spec 涵蓋 pages.config 的每一個單元", () => {
  expect(Object.keys(UNITS).sort()).toEqual(Object.keys(pages).sort());
});

/** 等到畫面不會再自己變動為止：字體載完、每張圖都下載完。 */
async function settle(page: Page) {
  // Next 的開發工具徽章會蓋在角落，內容隨編譯狀態變動
  await page.addStyleTag({ content: "nextjs-portal { display: none !important }" });
  await page.evaluate(async () => {
    // next/image 的 lazy 圖不進視窗就不下載，fullPage 會拍到半張；改成 eager 直接抓完
    for (const image of document.images) image.loading = "eager";
    await document.fonts.ready;
  });
  // 404 的圖 complete 也是 true，不會卡在這裡；真的卡住時訊息會指出是哪張
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          [...document.images].filter((image) => !image.complete).map((image) => image.src),
        ),
      { timeout: 30_000 },
    )
    .toEqual([]);
}

test.describe("靜態頁視覺回歸", () => {
  // dev server 是冷編譯，每個路由第一次進去要等 webpack；預設 30 秒不夠
  test.describe.configure({ timeout: 120_000 });

  const hubPaths = Object.values(hubs).map((hub) => hub.path);

  for (const path of ["/", ...hubPaths]) {
    test(`卡牆 ${path}`, async ({ page }) => {
      if (path === "/") await withoutWebGL(page);
      if (path === "/draw") await withoutScene(page);
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await settle(page);
      await expect(page).toHaveScreenshot(`hub-${path === "/" ? "home" : path.slice(1)}.png`, {
        fullPage: true,
      });
    });
  }

  for (const [key, unit] of Object.entries(UNITS)) {
    if (SETUP_PAGES.includes(pages[key].path)) {
      test(`${key} 設定頁`, async ({ page }) => {
        // 打怪闖關的 3D 巡禮在實機驗收，這裡檢查無 WebGL 的設定頁
        // 翻翻配對、終極密碼的設定頁有示範動畫，減少動態時停住不動
        if (key === "quiz-quest" || key === "memory" || key === "ultimate-password") await page.emulateMedia({ reducedMotion: "reduce" });
        await openSetup(page, pages[key].path);
        // 3D 模組延遲載入，確認桌機的替代圖已經掛上，再讓 settle 等圖片下載。
        if (key === "quiz-quest" && await page.evaluate(() => matchMedia("(min-width: 48rem)").matches)) {
          const valley = page.getByRole("region", { name: "闖關浮島" }).locator("img");
          await expect(valley).toBeVisible({ timeout: 30_000 });
          await valley.evaluate((image: HTMLImageElement) => image.decode());
        }
        // openSetup 已經等到設定卡；抽籤的開始鈕名字各頁不同，沒登記在 UNITS
        if (unit.start) await expect(page.getByRole("button", { name: unit.start, exact: true })).toBeVisible();
        await settle(page);
        await expect(page).toHaveScreenshot(`setup-${key}.png`);
      });
      continue;
    }

    const { start } = unit;
    if (start) {
      test(`${key} 介紹頁`, async ({ page }) => {
        await page.goto(pages[key].path);
        await expect(page.getByRole("button", { name: start, exact: true })).toBeVisible();
        await settle(page);
        await expect(page).toHaveScreenshot(`intro-${key}.png`, { fullPage: true });
      });
    }

    if (!unit.setup) {
      test(`${key} 頁面`, async ({ page }) => {
        await withoutScene(page);
        await page.goto(pages[key].path);
        await expect(page.locator("#game-stage")).toBeVisible();
        await settle(page);
        await expect(page).toHaveScreenshot(`page-${key}.png`);
      });
      continue;
    }

    test(`${key} 設定頁`, async ({ page }) => {
      // 沒有介紹頁的單元，設定卡旁邊就是 3D 場景，關掉才截得穩
      if (!start) await withoutWebGL(page);
      await page.goto(pages[key].path);
      if (start) await page.getByRole("button", { name: start, exact: true }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await settle(page);
      await expect(dialog).toHaveScreenshot(`setup-${key}.png`);
    });
  }
});
