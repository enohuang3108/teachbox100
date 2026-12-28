import { openSetup } from "./open-setup";
import { expect, test, type Page } from "@playwright/test";

/** 現在正在響的背景音樂多大聲，沒在響是 null */
const music = (page: Page) => page.evaluate(() => {
  type Howl = { _src: string; playing: () => boolean; volume: () => number };
  const howls = (window as unknown as { Howler?: { _howls: Howl[] } }).Howler?._howls ?? [];
  return howls.find((howl) => howl._src.includes("monopoly-bgm") && howl.playing())?.volume() ?? null;
});
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const saved = (page: Page, key: string) => page.evaluate((name) => JSON.parse(localStorage.getItem(name) ?? "{}").state, key);

test("背景音樂與音效各自靜音、各自調音量；開關各單元自己記，音量整站共用", async ({ page }) => {
  await openSetup(page, "/draw/wheel");
  expect(await music(page)).toBeNull();
  await button(page, "開始").click();
  await expect.poll(() => music(page)).toBeCloseTo(0.3);

  await button(page, "聲音設定").click();
  // 關音效，音樂照放
  await button(page, "關閉音效").click();
  await expect(button(page, "開啟音效")).toBeVisible();
  expect(await music(page)).toBeCloseTo(0.3);
  expect((await saved(page, "wheel-spinner")).sound).toBe(false);
  // 調音樂的音量，音效的不動
  await page.getByRole("slider", { name: "背景音樂音量" }).press("ArrowRight");
  await expect.poll(() => music(page)).toBeCloseTo(0.35);
  expect((await saved(page, "monopoly-audio")).sfxVolume).toBe(0.7);
  // 關音樂，再打開回到剛剛的音量
  await button(page, "關閉背景音樂").click();
  await expect.poll(() => music(page)).toBeNull();
  await button(page, "開啟背景音樂").click();
  await expect.poll(() => music(page)).toBeCloseTo(0.35);
  // 拉到底就是靜音
  await page.getByRole("slider", { name: "背景音樂音量" }).press("Home");
  await expect(button(page, "開啟背景音樂")).toBeVisible();
  await expect.poll(() => music(page)).toBeNull();

  // 別的單元不受這裡的開關影響
  await openSetup(page, "/draw/dice");
  await button(page, "開始").click();
  await expect.poll(() => music(page)).toBeCloseTo(0.35);
});

test("計時器預設不放音樂、可以自己開", async ({ page }) => {
  await openSetup(page, "/timer");
  await button(page, "開始").first().click();
  await button(page, "聲音設定").click();
  await expect(button(page, "開啟背景音樂")).toBeVisible();
  expect(await music(page)).toBeNull();
  await button(page, "開啟背景音樂").click();
  await expect.poll(() => music(page)).not.toBeNull();
});

test("手機的圓鈕排成一排時，聲音面板整塊都在畫面裡", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSetup(page, "/monopoly");
  await button(page, "開始遊戲").click();
  await button(page, "聲音設定").click();
  await expect(button(page, "關閉背景音樂")).toBeInViewport({ ratio: 1 });
  await expect(button(page, "關閉音效")).toBeInViewport({ ratio: 1 });
});

test("認識新臺幣的音樂等看得到的那面照片都到了才下載", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  const songs: string[] = [];
  page.on("request", (request) => { if (request.url().includes("monopoly-bgm")) songs.push(request.url()); });
  // 只卡最後一張朝外的照片；worker 的請求要從 context 攔
  await page.context().route("**/images/coins/2000.webp", async (route) => { await held; await route.continue(); });
  await page.goto("/coin/introduction");
  await page.waitForFunction(() => (window as unknown as { __engines?: Record<string, { drawn: boolean }> }).__engines?.["coin-intro"]?.drawn);
  await page.waitForTimeout(2000);
  expect(songs).toEqual([]);
  release();
  await expect.poll(() => songs.length, { timeout: 12_000 }).toBeGreaterThan(0);
});
