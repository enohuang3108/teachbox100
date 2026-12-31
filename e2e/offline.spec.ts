import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import liteUnits from "../lib/gl/lite-units.json" with { type: "json" };

// 開發模式沒有 service worker，只在打包版驗
test.skip(process.env.E2E_SERVER_MODE !== "production", "要打包版才有 service worker");

/** 假裝是從主畫面打開的 */
const asApp = (context: BrowserContext) =>
  context.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query) => (query.includes("display-mode: standalone") ? ({ ...real("all"), matches: true, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList) : real(query));
  });
const stored = (page: Page) => page.waitForFunction(() => localStorage.getItem("offline-assets-version"), null, { timeout: 90_000 });
const ready = (page: Page) => page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));

test("裝成 App、教材存好之後斷網：每個 3D 單元照樣畫得出來，圖不破", async ({ page, context }) => {
  test.setTimeout(240_000);
  await asApp(context);
  await page.goto("/timer");
  await ready(page);
  await stored(page);
  await context.setOffline(true);
  // 版本號是程式執行時才接上去的（音效），或寫在網址裡的（場景、字型）都要拿得到
  for (const url of ["/sounds/wheel-spin.mp3?v=2", "/sounds/cannon.mp3?v=2", "/fonts/unit/first.woff2?v=x"])
    expect(await page.evaluate((u) => fetch(u).then((r) => r.status, () => 0), url), url).toBe(200);

  for (const [name, { path }] of Object.entries(liteUnits)) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect
      .poll(() => page.evaluate((key) => { const e = (window as { __engines?: Record<string, { drawn: boolean; failed: boolean }> }).__engines?.[key]; return e?.failed ? "起不來" : e?.drawn ? "畫好了" : "還沒畫"; }, name), { timeout: 20_000, message: path })
      .toBe("畫好了");
    const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.src && !i.naturalWidth).map((i) => i.src));
    expect(broken, path).toEqual([]);
  }
  // 平常不會想到的兩處：噪音計的動物、設定頁的主題預覽圖
  for (const url of ["/launcher/animals/fox.bin?v=x", "/images/sponsor/sponsor-spring.webp"])
    expect(await page.evaluate((u) => fetch(u).then((r) => r.status, () => 0), url), url).toBe(200);
});

test("教材下載到一半斷了：說還沒存完，存到的留著，重新打開接著存完", async ({ page, context }) => {
  test.setTimeout(120_000);
  await asApp(context);
  const sent: string[] = [];
  await context.route(/sentry\.invalid\//, (route) => {
    sent.push(route.request().postData() ?? "");
    return route.fulfill({ status: 200, body: "{}" });
  });
  let broken = true;
  await context.route(/\/sounds\/territory-victory/, (route) => (broken ? route.abort() : route.continue()));
  await page.goto("/timer");
  await expect(page.getByText("教材還沒存完，連上網路會接著存")).toBeVisible({ timeout: 60_000 });
  expect(await page.evaluate(() => localStorage.getItem("offline-assets-version"))).toBeNull();
  expect(await page.evaluate(async () => (await (await caches.open("offline-assets")).keys()).length)).toBeGreaterThan(300);
  await expect.poll(() => sent.filter((body) => body.includes("離線教材沒存完")).length).toBe(1);
  expect(sent.find((body) => body.includes("離線教材沒存完"))).toContain('"lost":1');
  broken = false;
  await page.reload();
  await expect(page.getByText("教材存好了，沒網路也能用")).toBeVisible({ timeout: 60_000 });
  await stored(page);
});

test("網站改版：同一個檔名換了內容，裝成 App 的裝置會換成新的", async ({ page, context }) => {
  test.setTimeout(120_000);
  await asApp(context);
  await page.goto("/timer");
  await ready(page);
  await stored(page);
  await page.evaluate(async () => {
    await (await caches.open("offline-assets")).put("/launcher/monopoly.bin", new Response("舊版"));
    localStorage.setItem("offline-assets-version", "舊版");
  });
  await page.reload();
  await page.waitForFunction(() => localStorage.getItem("offline-assets-version") !== "舊版", null, { timeout: 60_000 });
  expect(await page.evaluate(async () => (await (await (await caches.open("offline-assets")).match("/launcher/monopoly.bin"))!.arrayBuffer()).byteLength)).toBeGreaterThan(10_000);
});
