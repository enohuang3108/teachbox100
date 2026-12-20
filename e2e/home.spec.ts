import { expect, test, type Page } from "@playwright/test";
import { withoutWebGL } from "./without-webgl";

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
  await withoutWebGL(page);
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
  await withoutWebGL(page);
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
  await withoutWebGL(page);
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
  await withoutWebGL(page);
  await page.goto("/");
  const opening = page.locator(".home-open");
  await expect(opening.getByRole("heading", { level: 1 })).toContainText("遊戲開始");
  for (const [name, href] of [
    ["玩城堡戰", "/quiz/cannon"],
    ["玩鋪軌大作戰", "/rail-rush"],
    ["玩教學大富翁", "/monopoly"],
    ["開始抽籤", "/draw"],
  ])
    await expect(page.locator(".home-stop").getByRole("link", { name })).toHaveAttribute("href", href);
  await page.waitForTimeout(2500); // 3D 通常一秒內啟動，等久一點，確定它真的沒有啟動
  await expect(page.locator(".home")).toHaveAttribute("data-scene", "still");
  await expect(page.locator(".home-canvas canvas")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "放火隕石" })).toBeHidden();
  await expect(page.getByRole("button", { name: /場景配色/ })).toBeHidden();
});

test("3D 準備好後換上畫布；捲到一站出現特效按鈕；捲到目錄卡片排好；離開首頁會收掉", async ({ page }) => {
  test.slow();
  // headless 用 CPU 畫，會被當成慢機收掉 3D；固定回報每格 16ms，讓它留著
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    let now = performance.now();
    window.requestAnimationFrame = (callback) => raf(() => callback((now += 16)));
  });
  // 沒選過就依月份：七月是夏天。不用 page.clock，它會蓋掉上面那個 requestAnimationFrame
  await page.addInitScript(() => (Date.prototype.getMonth = () => 6));
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`${error.name}: ${error.message} ${error.stack}`));
  await page.goto("/");
  await expect(page.locator('.home[data-scene="ready"] .home-canvas canvas')).toBeVisible({ timeout: 60_000 });

  await page.locator(".home-stop").nth(1).evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + 50));
  await page.getByRole("button", { name: "開動火車" }).click();

  // 換配色：場景重蓋、停在原位，重新整理還記得
  const at = await page.evaluate(() => scrollY);
  await page.getByRole("button", { name: "場景配色：夏天" }).click();
  await expect(page.getByRole("menuitemradio")).toHaveCount(6);
  // 不閃：舊畫布要留到新的蓋上來才拆，中間不能有沒畫布、或退回靜態圖的一刻
  await page.evaluate(() => {
    const w = window as Window & { __swap?: { blank: boolean; first: Element | null } };
    const home = document.querySelector<HTMLElement>(".home")!;
    const swap = { blank: false, first: home.querySelector(".home-canvas canvas") };
    w.__swap = swap;
    new MutationObserver(() => {
      if (home.dataset.scene !== "ready" || !home.querySelector(".home-canvas canvas")) swap.blank = true;
    }).observe(home, { subtree: true, childList: true, attributeFilter: ["data-scene"] });
  });
  await page.getByRole("menuitemradio", { name: "午夜" }).click();
  await page.waitForFunction(
    () => !(window as Window & { __swap?: { first: Element | null } }).__swap!.first!.isConnected,
    null,
    { timeout: 60_000 },
  );
  expect(await page.evaluate(() => (window as Window & { __swap?: { blank: boolean } }).__swap!.blank)).toBe(false);
  await expect(page.locator('.home[data-scene="ready"] .home-canvas canvas')).toHaveCount(1);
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

test("從各站進單元：首頁的筆刷蓋滿才換頁，單元頁的筆刷會掃走，畫不出 3D 也一樣", async ({ page }) => {
  test.slow();
  await withoutWebGL(page);
  // 換頁那一刻舊頁的筆刷每一格都要已經畫出來蓋滿，不然看得到換模型
  await page.addInitScript(() => {
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = ((update: ViewTransitionUpdateCallback) => {
      const brushes = [...document.querySelectorAll(".wipe path")];
      const svg = document.querySelector(".wipe svg");
      const fill = svg && getComputedStyle(svg).fill;
      Object.assign(window, { covered: brushes.map((brush) => getComputedStyle(brush).visibility), fill });
      return start(update);
    }) as typeof document.startViewTransition;
  });
  const fills: (string | undefined)[] = [];
  for (const [name, url] of [
    ["玩城堡戰", /\/quiz\/cannon$/],
    ["開始抽籤", /\/draw$/],
  ] as const) {
    await page.goto("/");
    await expect(page.locator('.home[data-scene="still"]')).toBeVisible();
    await expect(page.locator(".home-wipe")).toBeHidden();
    await page.waitForLoadState("networkidle"); // 還沒 hydrate 就點是一般連結，沒有筆刷
    await page.locator(".home-stop").getByRole("link", { name }).click();
    await expect(page).toHaveURL(url);
    expect((await page.evaluate(() => (window as Window & { covered?: string[] }).covered))?.filter((x) => x !== "visible")).toEqual([]);
    await expect(page.locator(".home")).toHaveCount(0);
    // 每座島一個筆刷色：單元頁收回去的筆刷跟首頁刷進來的同色
    const fill = await page.evaluate(() => (window as Window & { fill?: string }).fill);
    expect(await page.locator(".wipe svg").evaluate((svg) => getComputedStyle(svg).fill)).toBe(fill);
    fills.push(fill);
    await expect(page.locator(".wipe")).toBeHidden();
  }
  expect(new Set(fills).size).toBe(2);
  await expect(page.locator('main img[src*="draw"]')).toBeVisible();

  // 從選單進去、從 logo 回來也一樣：蓋滿才換頁，選單自己讓開
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "找教具" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "教學大富翁" }).click();
  await expect(page.getByRole("dialog", { name: "找教具" })).toBeHidden();
  await expect(page).toHaveURL(/\/monopoly$/);
  expect((await page.evaluate(() => (window as Window & { covered?: string[] }).covered))?.filter((x) => x !== "visible")).toEqual([]);
  await expect(page.locator(".wipe")).toBeHidden();
  await page.getByRole("link", { name: "回首頁" }).click();
  await expect(page.locator("html[data-wipe-back]")).toHaveCount(1);
  await expect(page.locator(".home")).toBeVisible();
  expect((await page.evaluate(() => (window as Window & { covered?: string[] }).covered))?.filter((x) => x !== "visible")).toEqual([]);
  await expect(page.locator(".home-wipe")).toBeHidden();

  // 沒有 3D 要等的單元不用筆刷，直接淡入淡出
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "找教具" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "翻牌配對" }).click();
  await expect(page).toHaveURL(/\/memory$/);
  await expect(page.locator(".wipe")).toHaveCount(0);
  await page.getByRole("link", { name: "回首頁" }).click();
  await expect(page.locator(".home")).toBeVisible();
  await expect(page.locator("html[data-wipe-back]")).toHaveCount(0);
});
