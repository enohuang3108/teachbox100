import { expect, test } from "@playwright/test";
import liteUnits from "../lib/gl/lite-units.json" with { type: "json" };

// 開發模式沒有 service worker，只在打包版驗
test.skip(process.env.E2E_SERVER_MODE !== "production", "要打包版才有 service worker");

test("裝成 App、教材存好之後斷網：每個 3D 單元照樣畫得出來，圖不破", async ({ page, context }) => {
  test.setTimeout(240_000);
  // 假裝是從主畫面打開的
  await context.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query) => (query.includes("display-mode: standalone") ? ({ ...real("all"), matches: true, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList) : real(query));
  });
  await page.goto("/timer");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
  await page.waitForFunction(() => localStorage.getItem("offline-assets-version"), null, { timeout: 90_000 });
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
});
