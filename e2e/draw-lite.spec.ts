import { expect, test, type Page } from "@playwright/test";
import { withoutScene } from "./without-webgl";

// 抽籤六頁自己的引擎（/draw-lite，實驗中）：六頁共用一個 worker、一張畫布，換頁時鏡頭接著飛
if (process.platform === "darwin") test.use({ launchOptions: { args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] } });

type Engine = { drawn: boolean; worker: Worker; canvas: HTMLCanvasElement };
type LiteWindow = Window & { __engines?: { draw?: Engine }; __first?: Engine; __x?: number[] };

const drawn = (page: Page) => page.waitForFunction(() => (window as LiteWindow).__engines?.draw?.drawn, null, { timeout: 30_000 });
/** 還是一開始那個 worker，而且同一張畫布就在這一頁的舞台裡 */
const sameEngine = (page: Page) =>
  page.evaluate(() => {
    const { __engines, __first } = window as LiteWindow, now = __engines?.draw;
    return !!now && now === __first && document.querySelectorAll("canvas").length === 1 && document.querySelector("[data-draw-stage] canvas") === now.canvas;
  });

test("島 → 轉盤 → 上一頁：同一個 worker、同一張畫布，鏡頭飛回來", async ({ page }) => {
  await page.goto("/draw-lite");
  await drawn(page);
  await page.evaluate(() => { const w = window as LiteWindow; w.__first = w.__engines!.draw; });
  const tag = page.getByRole("navigation", { name: "選一種" }).getByRole("link", { name: "抽籤轉盤" });
  await tag.click();
  await expect(page).toHaveURL(/\/draw-lite\/wheel$/);
  await expect(page.getByRole("textbox", { name: "名單，一行一個" })).toBeVisible();
  expect(await sameEngine(page)).toBe(true);
  // 停超過寬限的 1 秒：這一頁接手了就不能被上一頁收掉
  await page.waitForTimeout(1500);
  expect(await sameEngine(page)).toBe(true);

  // 每一格記下名牌在哪：跟著機器走，鏡頭從轉盤前飛回來時會掃過畫面
  await page.evaluate(() => {
    const seen: number[] = ((window as LiteWindow).__x = []);
    const look = () => {
      const el = document.querySelector<HTMLElement>('[data-tool="wheel"]');
      if (el?.style.transform) seen.push(el.getBoundingClientRect().x);
      requestAnimationFrame(look);
    };
    look();
  });
  await page.goBack();
  await expect(tag).toBeVisible();
  await expect.poll(() => page.evaluate(() => { const x = (window as LiteWindow).__x!; return Math.max(...x) - Math.min(...x); }), { timeout: 10_000 }).toBeGreaterThan(50);
  expect(await sameEngine(page)).toBe(true);
});

test("點島上的機器就進它的設定，連到同一版的網址", async ({ page }) => {
  await page.goto("/draw-lite");
  await drawn(page);
  // 名牌在機器底座前面，往上一點就是機器本身
  const tag = page.locator('[data-tool="gacha"]');
  await expect(tag).toHaveAttribute("style", /transform/);
  const box = (await tag.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y - 40);
  await expect(page).toHaveURL(/\/draw-lite\/gacha$/);
  await expect(page.getByRole("navigation", { name: "麵包屑" }).getByRole("link", { name: "抽籤" })).toHaveAttribute("href", "/draw-lite");
});

const STILL = /islands(\/|%2F)draw/;

test("一般瀏覽器不下載靜態圖", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => STILL.test(request.url()) && asked.push(request.url()));
  await page.goto("/draw-lite");
  await drawn(page);
  await page.waitForLoadState("networkidle");
  expect(asked).toEqual([]);
});

test("拿不到 OffscreenCanvas：放靜態圖，名牌照樣進得去", async ({ page }) => {
  await withoutScene(page);
  const still = page.waitForResponse(STILL);
  await page.goto("/draw-lite");
  expect((await still).ok()).toBe(true);
  await expect(page.locator("main canvas")).toHaveCount(0);
  await page.getByRole("navigation", { name: "選一種" }).getByRole("link", { name: "骰子" }).click();
  await expect(page).toHaveURL(/\/draw-lite\/dice$/);
});
