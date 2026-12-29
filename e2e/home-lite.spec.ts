import { expect, test } from "@playwright/test";
import { keepScene } from "./without-webgl";

test.beforeEach(({ page }) => keepScene(page));

// 首頁自己的引擎：開場的靜態圖只給 3D 起不來的瀏覽器，一般瀏覽器不下載
const CORNER = /\/images\/home\/corner(-tall)?\.webp/;

test("一般瀏覽器：開場 3D 畫出來，不下載開場靜態圖", async ({ page }) => {
  const stills: string[] = [];
  page.on("request", (request) => CORNER.test(request.url()) && stills.push(request.url()));
  await page.goto("/");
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
  await page.goto("/");
  await expect(page.locator("html[data-home-still]")).toHaveCount(1);
  expect((await still).ok()).toBe(true);
  const image = await page.locator(".home-open").evaluate((el) => getComputedStyle(el, "::after").backgroundImage);
  expect(image).toMatch(/corner/);
});

test("畫面停著時，陰影圖不會每一格都重畫", async ({ page }) => {
  test.slow(); // 電腦很忙時一秒只有幾格，扭蛋要很久才落定
  await page.goto("/");
  await page.waitForFunction(() => (window as Window & { __engines?: Record<string, { drawn: boolean }> }).__engines?.home?.drawn, null, { timeout: 30_000 });
  // worker 每秒回報平均繪製次數；人、羊、熱氣球一直在動，陰影每 3 格更新一次，平均約是畫面那一趟的三分之一
  const ratio = () => page.evaluate(() => new Promise<number>((done) => {
    const worker = (window as unknown as { __engines: { home: { worker: Worker } } }).__engines.home.worker;
    worker.addEventListener("message", function once(e: MessageEvent) {
      if (e.data.type !== "stats" || e.data.seen < 150) return; // 整座世界都到了才算
      worker.removeEventListener("message", once);
      done(e.data.shadowAvg / (e.data.drawsAvg - e.data.shadowAvg));
    });
  }));
  await expect.poll(ratio, { timeout: 60_000 }).toBeLessThan(0.6);
});

test("在設定換主題，回首頁就是那一套；重新整理後記得", async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem("home-theme")) localStorage.setItem("home-theme", "winter"); });
  const rest = () => page.waitForFunction(() => (window as Window & { __engines?: Record<string, { drawn: boolean }> }).__engines?.home?.drawn, null, { timeout: 30_000 });
  await page.goto("/");
  await rest();
  // 開場草地的正中央：冬天是雪白，午夜是深藍
  const grass = async () => {
    const shot = (await page.screenshot()).toString("base64");
    return page.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const c = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
      c.drawImage(image, 0, 0);
      const { data: px } = c.getImageData(Math.round(image.width * 0.7), Math.round(image.height * 0.3), Math.round(image.width * 0.25), Math.round(image.height * 0.6));
      let sum = 0;
      for (let i = 0; i < px.length; i += 4) sum += px[i];
      return sum / (px.length / 4);
    }, shot);
  };
  const winter = await grass();
  await page.getByRole("button", { name: "登入", exact: true }).click();
  await page.getByRole("menuitem", { name: "設定" }).click();
  await page.getByRole("radio", { name: "午夜" }).click();
  await page.getByRole("link", { name: "回到首頁" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await rest();
  await expect.poll(grass, { timeout: 10_000 }).toBeLessThan(winter - 50);
  await page.reload();
  await rest();
  await expect.poll(grass, { timeout: 10_000 }).toBeLessThan(winter - 50);
});

test("worker 一直沒回應：收著的頁面內容照樣放出來", async ({ page }) => {
  await page.addInitScript(() => {
    window.Worker = class extends EventTarget { postMessage() {} terminate() {} } as unknown as typeof Worker;
    // 電腦很忙時畫面會先出現，那時照設計不收；這裡固定成「還沒上畫面」
    const entries = performance.getEntriesByType.bind(performance);
    performance.getEntriesByType = (type) => (type === "paint" ? [] : entries(type));
    // 記下真的有收過，不然這條測試什麼都沒測到
    const seen = window as Window & { __held?: boolean };
    new MutationObserver(() => { if (document.documentElement.dataset.engineHold !== undefined) seen.__held = true; }).observe(document, { attributes: true, subtree: true, attributeFilter: ["data-engine-hold"] });
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => (window as Window & { __held?: boolean }).__held)).toBe(true);
  await expect(page.locator("html[data-engine-hold]")).toHaveCount(0);
});

test("在別頁滑過 logo：首頁先畫好一格就停，不在背景一直畫；點進去接著動", async ({ page }) => {
  await page.goto("/timer");
  const rest: string[] = [];
  page.on("request", (request) => /home-(rest|field)\.bin/.test(request.url()) && rest.push(request.url()));
  type Engines = Window & { __engines?: Record<string, { drawn: boolean; worker: Worker }> };
  const logo = page.getByRole("link", { name: "回首頁" }).first();
  await logo.hover();
  await page.waitForFunction(() => (window as Engines).__engines?.home?.drawn, null, { timeout: 20_000 });
  // 整座世界是第一格之後的下一格才下載：一直在畫的話，這段時間早就抓了
  await page.waitForTimeout(2500);
  expect(rest).toEqual([]);
  await logo.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('.home[data-scene="ready"]')).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => rest.length, { timeout: 20_000 }).toBeGreaterThan(0);
  await expect(page.locator("html[data-home-still]")).toHaveCount(0);
});

test("捲在找教具時進單元再按上一頁：3D 不會在卡片後面閃一下", async ({ page }) => {
  // 每一格記下：人在目錄、畫布卻看得到的次數
  await page.addInitScript(() => {
    const seen = window as Window & { __flash?: number; __ready?: number };
    const look = () => {
      const home = document.querySelector<HTMLElement>('.home[data-scene="ready"]'), games = document.getElementById("games"), canvas = document.querySelector(".home-canvas");
      if (home && games && canvas && games.getBoundingClientRect().top < -2) {
        seen.__ready = (seen.__ready ?? 0) + 1;
        if (getComputedStyle(canvas).visibility !== "hidden") seen.__flash = (seen.__flash ?? 0) + 1;
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto("/");
  await expect(page.locator('.home[data-scene="ready"]')).toBeVisible({ timeout: 30_000 });
  await page.locator('#games a[href="/timer"]').scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await page.locator('#games a[href="/timer"]').click();
  await expect(page).toHaveURL(/\/timer$/, { timeout: 30_000 });
  await page.evaluate(() => Object.assign(window, { __flash: 0, __ready: 0 }));
  await page.goBack();
  await expect.poll(() => page.evaluate(() => (window as Window & { __ready?: number }).__ready), { timeout: 30_000 }).toBeGreaterThan(20);
  expect(await page.evaluate(() => (window as Window & { __flash?: number }).__flash)).toBe(0);
  // 往回捲，島要回來
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect(page.locator(".home-canvas")).toBeVisible();
});

test("捲在找教具附近時進別頁再按上一頁：3D 接上之前不會閃過靜態版的文字與按鈕", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('.home[data-scene="ready"]')).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => scrollTo(0, document.querySelector("#games")!.getBoundingClientRect().top + scrollY - innerHeight * 0.6));
  await page.waitForTimeout(300);
  await page.locator('a[href="/privacy"]').last().evaluate((a: HTMLElement) => a.click());
  await expect(page).toHaveURL(/\/privacy$/);
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const seen: number[] = [];
    Object.assign(window, { seen });
    // 每一格記下最後一站的文字看得到多少；rAF 裡讀到的就是這一格要畫的
    const look = () => {
      const copy = [...document.querySelectorAll<HTMLElement>(".home-copy")].at(-1);
      if (copy && copy.getBoundingClientRect().bottom > 0) seen.push(Number(getComputedStyle(copy).opacity));
      requestAnimationFrame(look);
    };
    look();
  });
  await page.goBack();
  await expect(page.locator('.home[data-scene="ready"]')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(300);
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(seen.length).toBeGreaterThan(3);
  expect(Math.max(...seen)).toBeLessThan(0.05);
});
