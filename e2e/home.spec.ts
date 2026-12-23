import { expect, test, type Page } from "@playwright/test";
import { keepScene, withoutScene } from "./without-webgl";

/** 蒐集某一頁卡牆上的單元連結，去重後排序 */
async function unitHrefs(page: Page, selector: string) {
  const hrefs = await page
    .locator(selector)
    .evaluateAll((links) =>
      [...new Set(links.map((link) => link.getAttribute("href")))].filter(
        (href): href is string => Boolean(href),
      ),
    );
  return hrefs.sort();
}

/**
 * 這不是逐像素快照，而是全站教材入口的合約：首頁的目錄直接列出每一個單元，
 * 沒選到的分類也在 HTML 裡；分類頁列出旗下單元。
 * 若新增單元卻漏掛，或任何連結變成壞路徑，這個測試會失敗。
 */
test("首頁目錄列出全部單元，分類頁列出旗下所有單元", async ({ page }) => {
  // 一個測試裡冷編譯三個路由；全套平行跑時 dev server 同時在編別的頁，30 秒不夠
  test.slow();
  // 路由是否可編譯由 pnpm build 保護；這裡只驗證公開入口。
  // 不逐頁導航進每個單元，避免 Next 開發伺服器第一次編譯所有路由時，
  // 讓測試把編譯時間誤判成產品失敗。
  await page.goto("/");
  expect(await unitHrefs(page, '#games a[href^="/"]')).toEqual([
    "/clock/current-time",
    "/coin",
    "/coin/buy",
    "/coin/change",
    "/coin/equivalent",
    "/coin/introduction",
    "/coin/pay",
    "/coin/value",
    "/draw/dice",
    "/draw/gacha",
    "/draw/ichiban",
    "/draw/ladder",
    "/draw/wheel",
    "/memory",
    "/monopoly",
    "/multiplication",
    "/noise",
    "/quiz/cannon",
    "/quiz/morris",
    "/quiz/quest",
    "/quiz/territory",
    "/rail-rush",
    "/scoreboard",
    "/timer",
    "/ultimate-password",
  ]);

  await page.goto("/draw");
  expect(await unitHrefs(page, 'main nav a[href^="/draw/"]')).toEqual([
    "/draw/dice",
    "/draw/gacha",
    "/draw/ichiban",
    "/draw/ladder",
    "/draw/wheel",
  ]);

  await page.goto("/coin");
  expect(await unitHrefs(page, 'main ol a[href^="/coin/"]')).toEqual([
    "/coin/buy",
    "/coin/change",
    "/coin/equivalent",
    "/coin/introduction",
    "/coin/pay",
    "/coin/value",
  ]);
});

test("目錄依用途分三類，預設課堂工具，用點的或方向鍵切換", async ({ page }) => {
  await withoutScene(page);
  await page.goto("/");
  const games = page.locator("#games");
  await expect(games.getByRole("tab", { name: "課堂工具" })).toHaveAttribute("aria-selected", "true");
  await expect(games.getByRole("link", { name: /^抽籤轉盤/ })).toBeVisible();
  await expect(games.getByRole("link", { name: /^教學大富翁/ })).toBeHidden();

  await games.getByRole("tab", { name: "全班一起玩" }).click();
  await expect(games.getByRole("link", { name: /^教學大富翁/ })).toBeVisible();
  await expect(games.getByRole("link", { name: /^抽籤轉盤/ })).toBeHidden();

  await page.keyboard.press("ArrowRight");
  await expect(games.getByRole("tab", { name: "自己練習" })).toHaveAttribute("aria-selected", "true");
  await expect(games.getByRole("link", { name: /^認識新臺幣/ })).toBeVisible();

  // 進單元再按上一頁，停在剛才的分類
  await games.getByRole("link", { name: /^九九乘法/ }).click();
  await expect(page).toHaveURL(/\/multiplication$/);
  await page.goBack();
  await expect(games.getByRole("tab", { name: "自己練習" })).toHaveAttribute("aria-selected", "true");
});

test("「找教具」選單蓋在目前畫面上：不捲動不換頁，24 個單元分三欄，桌機一屏看完、手機可以滑", async ({ page }) => {
  await withoutScene(page);
  await page.goto("/");
  await page.evaluate(() => window.scrollTo(0, innerHeight * 1.3));
  const before = await page.evaluate(() => scrollY);
  const open = page.getByRole("button", { name: "找教具" });
  await open.click();
  const menu = page.getByRole("dialog", { name: "找教具" });
  await expect(menu).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(before);
  await expect(page).toHaveURL(/\/$/);
  for (const name of ["課堂工具", "全班一起玩", "自己練習"])
    await expect(menu.getByRole("region", { name }).getByRole("link")).toHaveCount(8);

  const overflow = () => menu.evaluate((el) => el.scrollHeight - el.clientHeight);
  for (const [width, height] of [[1440, 900], [1366, 620], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    expect(await overflow(), `${width}x${height} 要一屏看完`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await overflow()).toBeGreaterThan(0);
  await menu.getByRole("link", { name: "九九乘法練習" }).scrollIntoViewIfNeeded();
  await expect(menu.getByRole("link", { name: "九九乘法練習" })).toBeInViewport();

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(open).toBeFocused();
  await open.click();
  await menu.getByRole("link", { name: "噪音計" }).click();
  await expect(page).toHaveURL(/\/noise$/);
  await expect(menu).toBeHidden();
});

test("首頁的字都在首頁專用的小字型裡，不會去抓完整字型", async ({ browser }) => {
  // 完整字型約 17 MB，由 service worker 在頁面到齊後才抓；這裡擋掉它，只看首頁自己要的
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  await withoutScene(page);
  const slices: string[] = [];
  page.on("request", (request) => {
    if (/chiron-goround-tc/.test(request.url())) slices.push(request.url());
  });
  await page.goto("/");
  for (const name of ["全班一起玩", "自己練習"])
    await page.getByRole("tab", { name }).click();
  await page.getByRole("button", { name: "找教具" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "使用分享連結" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  // 紅了就重跑 uv run scripts/home-assets.py
  expect(slices).toEqual([]);
  await context.close();
});

test("跑不動 3D 時看靜態圖：開場有標題、各站的島都進得去，沒有特效按鈕", async ({ page }) => {
  await withoutScene(page);
  await page.goto("/");
  const opening = page.locator(".home-open");
  await expect(opening.getByRole("heading", { level: 1 })).toContainText("遊戲開始");
  for (const [name, href] of [
    ["玩城堡戰", "/quiz/cannon"],
    ["玩全線通車", "/rail-rush"],
    ["玩教學大富翁", "/monopoly"],
    ["開始抽籤", "/draw"],
  ])
    await expect(page.locator(".home-stop").getByRole("link", { name })).toHaveAttribute("href", href);
  await page.waitForTimeout(2500); // 3D 通常一秒內啟動，等久一點，確定它真的沒有啟動
  await expect(page.locator("html[data-home-still]")).toHaveCount(1);
  await expect(page.locator(".home-canvas")).toBeHidden();
  await expect(page.getByRole("button", { name: "放火隕石" })).toBeHidden();
  await expect(page.getByRole("button", { name: /場景配色/ })).toBeHidden();
});

test("3D 準備好後換上畫布；捲到一站出現特效按鈕；捲到目錄卡片排好；離開首頁會收掉", async ({ page }) => {
  test.slow();
  await keepScene(page);
  // 沒選過就依月份：七月是夏天
  await page.addInitScript(() => (Date.prototype.getMonth = () => 6));
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`${error.name}: ${error.message} ${error.stack}`));
  await page.goto("/");
  await expect(page.locator('.home[data-scene="ready"] .home-canvas canvas')).toBeVisible({ timeout: 60_000 });

  await page.locator(".home-stop").nth(1).evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + 50));
  await page.getByRole("button", { name: "開動火車" }).click();

  // 換配色：停在原位，重新整理還記得
  const at = await page.evaluate(() => scrollY);
  await page.getByRole("button", { name: "場景配色：夏天" }).click();
  await expect(page.getByRole("menuitemradio")).toHaveCount(6);
  // 不閃：同一張畫布換顏色，中間不能退回靜態圖
  const canvas = await page.locator(".home-canvas canvas").elementHandle();
  await page.getByRole("menuitemradio", { name: "午夜" }).click();
  await expect(page.getByRole("button", { name: "場景配色：午夜" })).toBeAttached();
  expect(await canvas!.evaluate((el) => el.isConnected && el.closest<HTMLElement>(".home")!.dataset.scene)).toBe("ready");
  expect(await page.evaluate(() => scrollY)).toBe(at);
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.getByRole("button", { name: "場景配色：午夜" })).toBeVisible();
  await expect(page.locator('.home[data-scene="ready"] .home-canvas canvas')).toBeVisible({ timeout: 60_000 });

  await page.locator("#games").evaluate((el) => el.scrollIntoView());
  await expect(page.locator("#games")).toBeInViewport();
  // 方塊排成卡片後才看得到字
  const card = page.locator("#games").getByRole("link", { name: /^噪音計/ });
  await expect(card).toHaveCSS("opacity", "1", { timeout: 30_000 });
  await card.click();
  await expect(page).toHaveURL(/\/noise$/);
  await expect(page.locator(".home-canvas")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("從首頁各站、選單進有 3D 的單元，從 logo 回來：直接換頁，沒有東西蓋著", async ({ page }) => {
  await withoutScene(page);
  await page.goto("/");
  await expect(page.locator("html[data-home-still] .home")).toBeVisible();
  await page.locator(".home-stop").getByRole("link", { name: "開始抽籤" }).click();
  await expect(page).toHaveURL(/\/draw$/);
  await expect(page.locator('main img[src*="draw"]')).toBeVisible();

  await page.goto("/");
  await page.getByRole("button", { name: "找教具" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "教學大富翁" }).click();
  await expect(page).toHaveURL(/\/monopoly$/);
  await expect(page.getByRole("dialog", { name: "找教具" })).toHaveCount(0);
  await page.getByRole("link", { name: "回首頁" }).click();
  await expect(page.locator(".home")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("3D 跑到一半停掉：標題、四站的文字與按鈕都還在，換成靜態圖；再回來不重開", async ({ page }) => {
  await keepScene(page);
  await page.goto("/");
  await expect(page.locator('.home[data-scene="ready"]')).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => window.scrollTo(0, innerHeight * 1.5));
  await expect(page.getByRole("button", { name: "放火隕石" })).toBeVisible();
  await page.evaluate(() => (window as unknown as { __engines: Record<string, { worker: Worker }> }).__engines.home.worker.dispatchEvent(new MessageEvent("message", { data: { type: "fail", error: "測試" } })));
  await expect(page.locator(".home-canvas")).toBeHidden();
  await expect(page.getByRole("button", { name: "放火隕石" })).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("opacity", "1");
  await expect(page.locator(".home-hero")).toBeVisible();
  await expect(page.locator(".home-stop").getByRole("link", { name: "玩城堡戰" })).toBeVisible();
  // 進別頁再回來：不再開引擎
  await page.getByRole("button", { name: "找教具" }).click();
  await page.getByRole("dialog").getByRole("link", { name: /計時/ }).click();
  await expect(page).toHaveURL(/\/timer$/);
  await page.getByRole("link", { name: "回首頁" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __engines: Record<string, unknown> }).__engines.home)).toBeUndefined();
});
