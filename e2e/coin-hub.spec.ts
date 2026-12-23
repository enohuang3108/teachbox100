import { expect, test, type Page } from "@playwright/test";

// 認識金錢分類頁：小火車串起六站，每一站就是連結。橫的大螢幕是 3D，手機與直的螢幕是一條 3D 加六張卡片
const ORDER = ["/coin/introduction", "/coin/equivalent", "/coin/value", "/coin/pay", "/coin/buy", "/coin/change"];
type Engines = Window & { __engines: Record<string, { worker: Worker; drawn: boolean; complete: number | null }> };
const stops = (page: Page) => page.locator('main ol a[href^="/coin/"]');
/** 卡片上的說明；「?」裡也有同一段字，只看頁面本體 */
const note = (page: Page) => page.locator("main").getByText("建議二年級、學過借位減法之後再來");
const boxes = (page: Page) => stops(page).evaluateAll((all) => all.map((a) => { const b = a.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }));
const complete = (page: Page) => expect.poll(() => page.evaluate(() => (window as unknown as Engines).__engines?.["coin-hub"]?.complete ?? null), { timeout: 30_000 }).not.toBeNull();

test("六站照學習順序排在場景上，點一站就進那個單元", async ({ page }, { project }) => {
  test.skip(project.name === "mobile", "手機是卡片，下一題測");
  const errors: string[] = [];
  page.on("console", (m) => { if (/場景檔少了|自己的引擎/.test(m.text())) errors.push(m.text()); });
  await page.goto("/coin");
  await complete(page);
  expect(errors).toEqual([]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  expect(await stops(page).evaluateAll((all) => all.map((a) => a.getAttribute("href")))).toEqual(ORDER);

  await expect(note(page)).toBeHidden();

  // 位置由引擎算：都在畫面裡，後排由左到右 1、2、3，前排由右到左 4、5、6
  await expect.poll(async () => (await boxes(page)).every((b) => b.w > 100 && b.h > 80)).toBe(true);
  const at = await boxes(page), { width, height } = page.viewportSize()!;
  for (const b of at) { expect(b.x).toBeGreaterThan(-20); expect(b.x + b.w).toBeLessThan(width + 20); expect(b.y + b.h).toBeLessThan(height + 1); }
  expect(at[0].x).toBeLessThan(at[1].x); expect(at[1].x).toBeLessThan(at[2].x);
  expect(at[3].x).toBeGreaterThan(at[4].x); expect(at[4].x).toBeGreaterThan(at[5].x);
  for (const front of at.slice(3)) for (const back of at.slice(0, 3)) expect(front.y).toBeGreaterThan(back.y);

  await page.getByRole("link", { name: /等值換算/ }).first().click();
  await expect(page).toHaveURL(/\/coin\/equivalent$/);
});

test("手機與直的螢幕是六張卡片，寫得出每一關練什麼；畫不出 3D 也一樣", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/coin");
  await expect(stops(page)).toHaveCount(6);
  await expect(note(page)).toBeVisible();
  const at = await boxes(page);
  for (let i = 1; i < 6; i++) expect(at[i].y).toBeGreaterThan(at[i - 1].y + at[i - 1].h - 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await page.setViewportSize({ width: 1280, height: 800 });
  await complete(page);
  await page.evaluate(() => (window as unknown as Engines).__engines["coin-hub"].worker.postMessage({ type: "lose" }));
  await expect(page.locator("[data-world]")).toHaveCount(0);
  await expect(note(page)).toBeVisible();
  await expect(page.locator("main h1")).toBeInViewport();
});

test("介紹、學習順序與常見問題收在「?」裡，伺服器的 HTML 就有", async ({ page, request }) => {
  const html = await (await request.get("/coin")).text();
  for (const text of ["建議的學習順序", "知道「同一個金額可以有很多種湊法」", "六個單元要照什麼順序玩？"]) expect(html).toContain(text);
  await page.goto("/coin");
  await page.getByRole("button", { name: "說明" }).click();
  const help = page.getByRole("dialog", { name: "認識金錢說明" });
  await expect(help.getByRole("heading", { name: "建議的學習順序" })).toBeVisible();
  await expect(help.getByRole("link", { name: "找零", exact: true }).first()).toHaveAttribute("href", "/coin/change");
});
