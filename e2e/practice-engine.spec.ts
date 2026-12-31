import { expect, test, type Locator, type Page } from "@playwright/test";
import { openScene } from "./open-setup";

// 教學單元的 3D 那條路（自己的引擎，components/practice-lite/）。其他 spec 用 openSetup 測的是平面版。
// 按鈕疊在 3D 的東西上，位置由 worker 算好送來：按名稱點驗不出按鈕疊錯地方，所以這裡都看位置。

const UNITS = { clock: "/clock/current-time", "coin-pay": "/coin/pay", "coin-buy": "/coin/buy", "coin-change": "/coin/change", "coin-equivalent": "/coin/equivalent", "coin-value": "/coin/value", multiplication: "/multiplication", noise: "/noise", scoreboard: "/scoreboard" };
type Engines = Window & { __engines: Record<string, { worker: Worker; drawn: boolean; complete: number | null }> };

const drawn = (page: Page, key: string) => expect.poll(() => page.evaluate((k) => (window as unknown as Engines).__engines?.[k]?.drawn ?? false, key), { timeout: 30_000 }).toBe(true);
const start = (page: Page) => page.getByRole("dialog").getByRole("button", { name: "開始練習", exact: true }).click();
/** 顯示卡被收走；之後要看到平面版的教具，不能只剩空的舞台 */
async function loseGpu(page: Page, key: string) {
  await page.evaluate((k) => (window as unknown as Engines).__engines[k].worker.postMessage({ type: "lose" }), key);
  const tool = page.locator("[data-flat] > div").first();
  await expect(tool).toHaveCSS("opacity", "1");
  await expect.poll(() => tool.evaluate((el) => { const b = el.firstElementChild?.getBoundingClientRect(); return b ? Math.min(b.width, b.height) : 0; })).toBeGreaterThan(100);
  await expect(page.locator("[data-world]")).toHaveCount(0);
}
const boxOf = async (target: Locator) => { const b = (await target.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 }; return { ...b, cx: b.x + b.width / 2, cy: b.y + b.height / 2 }; };
/** 場景檔少了形狀、worker 出錯都寫在 console */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => { if (/場景檔少了|自己的引擎/.test(m.text())) errors.push(m.text()); });
  return errors;
}

for (const [key, path] of Object.entries(UNITS)) {
  test(`${path} 的 3D 畫得完整；上課途中顯示卡被收走，換成平面教具接著用`, async ({ page }, { project }) => {
    test.skip(project.name === "mobile", "手機的設定頁不畫場景");
    const errors = watchErrors(page);
    await openScene(page, path);
    await drawn(page, key);
    await expect.poll(() => page.evaluate((k) => (window as unknown as Engines).__engines[k].complete !== null, key), { timeout: 30_000 }).toBe(true);
    if (!["noise", "scoreboard"].includes(key)) await start(page);
    await expect(page.locator("[data-world] canvas")).toBeAttached();
    expect(errors).toEqual([]);

    await loseGpu(page, key);
  });
}

test("計分板兩隊 PK：點翻頁記分牌的左右兩半加分，顯示卡被收走也接著計", async ({ page }) => {
  const errors = watchErrors(page);
  await openScene(page, "/scoreboard");
  await page.getByRole("radio", { name: "兩隊 PK" }).click();
  await page.getByRole("textbox", { name: "左邊隊名" }).fill("獅子隊");
  await page.getByRole("button", { name: "開始計分" }).click();
  await drawn(page, "scoreboard");
  const red = page.getByRole("button", { name: "獅子隊 加 1 分" }), blue = page.getByRole("button", { name: "藍隊 加 1 分" });
  // 左右各一半，中間不重疊，合起來佔掉大半個畫面寬
  await expect.poll(async () => { const l = await boxOf(red), r = await boxOf(blue), w = page.viewportSize()!.width; return l.x + l.width <= r.x + 1 && l.width + r.width > w * 0.6; }).toBe(true);
  await red.click();
  await red.click();
  await blue.click();
  const total = page.locator("#game-stage output");
  await expect(total).toHaveText("獅子隊 2 分，藍隊 1 分");
  expect(errors).toEqual([]);

  await page.evaluate(() => (window as unknown as Engines).__engines.scoreboard.worker.postMessage({ type: "lose" }));
  const scores = page.locator("[data-score-value]");
  await expect(scores).toHaveText(["2", "1"]);
  await red.click();
  await expect(scores).toHaveText(["3", "1"]);
});

test("付款：錢放到右邊的盤子上，點一下收回來", async ({ page }) => {
  const errors = watchErrors(page);
  await openScene(page, "/coin/pay");
  await start(page);
  await drawn(page, "coin-pay");
  const wallet = page.getByRole("group", { name: "錢包" });
  await wallet.getByRole("button", { name: "選擇 10元", exact: true }).click();
  await wallet.getByRole("button", { name: "選擇 100元", exact: true }).click();
  const coin = page.getByRole("button", { name: "移除 10元硬幣" }), bill = page.getByRole("button", { name: "移除 100元鈔票" });
  // 盤子在畫面右半（直的螢幕在主角下面）、題目框上方；鈔票比硬幣寬
  const card = await boxOf(wallet), wide = page.viewportSize()!.width > page.viewportSize()!.height;
  for (const money of [coin, bill]) {
    await expect.poll(async () => { const b = await boxOf(money); return b.width > 20 && b.height > 15 && b.cy < card.y && (!wide || b.cx > page.viewportSize()!.width / 2); }).toBe(true);
  }
  await expect.poll(async () => (await boxOf(bill)).width > (await boxOf(coin)).width).toBe(true);
  await coin.click();
  await expect(coin).toHaveCount(0);
  await expect(bill).toBeVisible();
  expect(errors).toEqual([]);

  // 換成平面版，放好的錢還在，照樣收得回來
  await loseGpu(page, "coin-pay");
  await bill.click();
  await expect(bill).toHaveCount(0);
});

test("購物：架上的商品按左到右排，拖進籃子後按鈕跟著到籃子裡", async ({ page }, { project }) => {
  await openScene(page, "/coin/buy");
  await start(page);
  await drawn(page, "coin-buy");
  const goods = page.getByRole("button", { name: /^選擇商品：/ }), cart = page.getByRole("region", { name: "購物車放置區域" });
  await expect(goods).toHaveCount(5);
  await expect.poll(async () => (await boxOf(goods.nth(4))).width).toBeGreaterThan(20);
  const shelf = await Promise.all([0, 1, 2, 3, 4].map((i) => boxOf(goods.nth(i))));
  if (project.name !== "mobile") expect(shelf.map((b) => b.cx)).toEqual([...shelf.map((b) => b.cx)].sort((a, b) => a - b));
  // 籃子在架子下面
  await expect.poll(async () => (await boxOf(cart)).cy).toBeGreaterThan(Math.max(...shelf.map((b) => b.cy)));

  const name = (await goods.first().getAttribute("aria-label"))!.match(/^選擇商品：(.+)，/)![1];
  if (project.name === "mobile") await goods.first().tap();
  else await goods.first().dragTo(cart);
  const taken = cart.getByRole("button", { name: `拿出 ${name}`, exact: true });
  await expect.poll(async () => { const b = await boxOf(taken), c = await boxOf(cart); return b.width > 15 && b.cx > c.x && b.cx < c.x + c.width; }).toBe(true);
  await taken.click();
  await expect(taken).toHaveCount(0);
});

for (const [key, path] of [["coin-change", "/coin/change"], ["coin-equivalent", "/coin/equivalent"]] as const) {
  test(`${path}：放上去的錢疊在右邊的盤子上，點一下收回來`, async ({ page }) => {
    await openScene(page, path);
    await start(page);
    await drawn(page, key);
    await page.getByRole("button", { name: "選擇 1元", exact: true }).click();
    const coin = page.getByRole("button", { name: "移除 1元硬幣" }), { width, height } = page.viewportSize()!;
    await expect.poll(async () => { const b = await boxOf(coin); return b.width > 15 && b.cx > width / 2 - (width < height ? width / 4 : 0) && b.cy < height * 0.75; }).toBe(true);
    await coin.click();
    await expect(coin).toHaveCount(0);
  });
}
