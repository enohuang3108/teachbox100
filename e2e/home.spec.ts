import { expect, test, type Page } from "@playwright/test";
import { keepScene, withoutScene } from "./without-webgl";

/** 換到別頁：dev server 第一次編譯那一頁要好幾秒，預設的 5 秒會誤紅 */
const COLD = { timeout: 30_000 };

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
 * 分類頁列出旗下單元。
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

test("按「找教具」（標題下面或右上角）跳到最下面：24 個單元分三欄，橫式螢幕一屏看完，沒有對話框", async ({ page }) => {
  await withoutScene(page);
  const covers = new Set<string>();
  page.on("request", (request) => { if (request.url().includes("/covers/")) covers.add(new URL(request.url()).pathname); });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect([...covers], "封面捲到附近才下載").toEqual([]);
  const inBar = page.getByRole("banner").getByRole("link", { name: "找教具" });
  const games = page.getByRole("region", { name: "找教具" });
  // 開場標題下面與右上角各一顆，做一樣的事
  for (const open of [page.locator(".home-open").getByRole("link", { name: "找教具" }), inBar]) {
    await page.evaluate(() => scrollTo(0, 0));
    await expect(games).not.toBeInViewport();
    await open.click();
    await expect(games.getByRole("heading", { name: "找教具" })).toBeFocused();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(inBar).toHaveCount(0); // 已經在這裡了，頂列收起這一顆
    await expect(page).toHaveURL(/\/$/);
  }
  for (const name of ["工具", "教學", "遊戲"])
    await expect(games.getByRole("region", { name }).getByRole("link")).toHaveCount(8);
  await expect.poll(() => covers.size).toBe(24);
  expect([...covers].filter((path) => !path.endsWith(".webp"))).toEqual([]);

  for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 620], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    await games.evaluate((el) => el.scrollIntoView());
    await expect(games.getByRole("heading", { name: "找教具" }), `${width}x${height}`).toBeInViewport({ ratio: 1 });
    await expect(games.getByRole("link", { name: "終極密碼" }), `${width}x${height} 要一屏看完`).toBeInViewport({ ratio: 1 });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("找教具的三組標籤一起篩選：怎麼按都找得到，再按一次取消，一次清除，進單元再回來還在", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await withoutScene(page);
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "找教具" }).click();
  const games = page.getByRole("region", { name: "找教具" });
  const tag = (group: string, name: string) => games.getByRole("radiogroup", { name: group }).getByRole("radio", { name, exact: true });
  const found = games.locator("li:not([inert])");
  const count = games.getByRole("status");
  const clear = games.getByRole("button", { name: "清除" });
  await expect(found).toHaveCount(24);
  await expect(count).toBeEmpty();
  await expect(clear).toHaveCount(0);

  await tag("類型", "遊戲").click();
  await tag("人數", "單人").click();
  await expect(found).toHaveText(["翻牌配對", "全線通車", "勇者大冒險"]);
  await expect(count).toHaveText("3 個");
  // 淡掉的還在原位，但按 Tab 會跳過去，直接到第一個符合的
  await expect(games.getByText("城堡戰", { exact: true })).toBeVisible();
  await tag("玩法", "不限").focus();
  await page.keyboard.press("Tab");
  await expect(games.getByRole("link", { name: "翻牌配對" })).toBeFocused();

  // 單人的遊戲沒有比賽：按下去換成比賽，人數讓開，類型不動
  await tag("玩法", "比賽").click();
  await expect(tag("人數", "不限")).toBeChecked();
  await expect(tag("類型", "遊戲")).toBeChecked();
  await expect(found).toHaveText(["教學大富翁", "領地戰", "城堡戰", "圈叉搶答"]);
  await tag("玩法", "比賽").click();
  await expect(tag("玩法", "不限")).toBeChecked();
  await expect(count).toHaveText("8 個");
  await clear.click();
  await expect(found).toHaveCount(24);
  await expect(clear).toHaveCount(0);

  // 手機把不符合的收起來
  await tag("類型", "教學").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(games.getByRole("heading", { name: "工具" })).toBeHidden();
  await expect(games.getByText("城堡戰", { exact: true })).toBeHidden();

  // 進單元看完再回來，選的還在、停在原位
  await games.getByRole("link", { name: "九九乘法練習" }).click();
  await expect(page).toHaveURL(/\/multiplication$/, COLD);
  await page.goBack();
  await expect(tag("類型", "教學")).toBeChecked();
  await expect(count).toHaveText("8 個");
  await expect(games.getByRole("link", { name: "九九乘法練習" })).toBeInViewport();
  await clear.click();
  await page.reload();
  await expect(found).toHaveCount(24);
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
  await page.getByRole("banner").getByRole("link", { name: "找教具" }).click();
  // 選了標籤才會出現的字也要在裡面（幾個、清除）
  await page.getByRole("radio", { name: "單人" }).click();
  await expect(page.getByRole("button", { name: "清除" })).toBeVisible();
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
  await page.getByRole("button", { name: "登入", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "我的教材" })).toBeVisible();
  await expect(page.getByRole("menuitemradio")).toHaveCount(0);
  await page.keyboard.press("Escape");
});

test("3D 準備好後換上畫布；捲到一站出現特效按鈕；跳到找教具、點進單元；離開首頁會收掉", async ({ page }) => {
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
  await page.getByRole("button", { name: "登入", exact: true }).click();
  await expect(page.getByRole("menuitemradio")).toHaveCount(6);
  // 不閃：同一張畫布換顏色，中間不能退回靜態圖
  const canvas = await page.locator(".home-canvas canvas").elementHandle();
  await page.getByRole("menuitemradio", { name: "午夜" }).click();
  await expect(page.getByRole("menuitemradio", { name: "午夜" })).toBeChecked();
  expect(await canvas!.evaluate((el) => el.isConnected && el.closest<HTMLElement>(".home")!.dataset.scene)).toBe("ready");
  expect(await page.evaluate(() => scrollY)).toBe(at);
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.locator('.home[data-scene="ready"] .home-canvas canvas')).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "登入", exact: true }).click();
  await expect(page.getByRole("menuitemradio", { name: "午夜" })).toBeChecked();
  await page.keyboard.press("Escape");

  await page.getByRole("banner").getByRole("link", { name: "找教具" }).click();
  await page.getByRole("region", { name: "找教具" }).getByRole("link", { name: "噪音計" }).click();
  await expect(page).toHaveURL(/\/noise$/, COLD);
  await expect(page.locator(".home-canvas")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("從首頁各站、找教具進有 3D 的單元，從 logo 回來：直接換頁，沒有東西蓋著", async ({ page }) => {
  await withoutScene(page);
  await page.goto("/");
  await expect(page.locator("html[data-home-still] .home")).toBeVisible();
  await page.locator(".home-stop").getByRole("link", { name: "開始抽籤" }).click();
  await expect(page).toHaveURL(/\/draw$/, COLD);
  await expect(page.locator('main img[src*="draw"]')).toBeVisible();

  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "找教具" }).click();
  await page.getByRole("region", { name: "找教具" }).getByRole("link", { name: "教學大富翁" }).click();
  await expect(page).toHaveURL(/\/monopoly$/, COLD);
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
  await page.getByRole("banner").getByRole("link", { name: "找教具" }).click();
  await page.getByRole("region", { name: "找教具" }).getByRole("link", { name: "計時器" }).click();
  await expect(page).toHaveURL(/\/timer$/, COLD);
  await page.getByRole("link", { name: "回首頁" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __engines: Record<string, unknown> }).__engines.home)).toBeUndefined();
});
