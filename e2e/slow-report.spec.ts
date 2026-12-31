import { expect, test, type Page } from "@playwright/test";

// 開發模式不送 Sentry，只在打包版驗；事件送到 sentry.invalid（instrumentation-client.ts）
test.skip(process.env.E2E_SERVER_MODE !== "production", "要打包版才會送 Sentry");
test.use({ serviceWorkers: "block" });

async function envelopes(page: Page) {
  const sent: string[] = [];
  await page.route(/sentry\.invalid\//, (route) => {
    sent.push(route.request().postData() ?? "");
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  return sent;
}

test("大富翁的圖超過 5 秒才到：送一筆，寫得出慢在圖片；正常時不送", async ({ page }) => {
  test.setTimeout(60_000);
  const sent = await envelopes(page);
  const slow = () => sent.filter((body) => body.includes("3D engine slow"));
  const tiles = page.locator("canvas[data-tiles]");
  await page.goto("/monopoly");
  await expect(tiles).toBeAttached({ timeout: 20_000 });
  await page.waitForTimeout(500);
  expect(slow()).toEqual([]);

  await page.route(/\/images\/monopoly\/landmark-01-/, async (route) => {
    await new Promise((done) => setTimeout(done, 6_000));
    await route.continue();
  });
  await page.goto("/timer");
  await page.goto("/monopoly");
  await expect.poll(() => slow().length, { timeout: 25_000 }).toBe(1);
  const took = Number(slow()[0].match(/"took":(\d+)/)![1]), pictures = Number(slow()[0].match(/"pictures":(\d+)/)![1]), text = Number(slow()[0].match(/"text":(\d+)/)![1]);
  expect(took).toBeGreaterThan(5_000);
  expect(pictures).toBeGreaterThan(5_000);
  expect(text).toBeLessThan(3_000);
  expect(slow()[0]).toContain('"finished":true');
});

test("瀏覽器空間滿了：題庫存不進去時送一筆，只有大小，沒有題庫名稱", async ({ page }) => {
  const sent = await envelopes(page);
  await page.addInitScript(() => localStorage.getItem("question-banks") ?? localStorage.setItem("question-banks", JSON.stringify({ state: { banks: [{ id: "b1", title: "秘密題庫", questions: [{ id: "q", type: "boolean", text: "秘密題目", answer: "是" }], off: [], updatedAt: 1 }] }, version: 0 })));
  await page.goto("/my/banks");
  const copy = page.getByRole("button", { name: "複製秘密題庫" });
  await expect(copy).toBeVisible();
  await page.evaluate(() => {
    let size = 1_000_000;
    for (let i = 0; size >= 1; i++) try { localStorage.setItem(`fill-${i}`, "x".repeat(size)); } catch { size = Math.floor(size / 2); }
  });
  await copy.click();
  const full = () => sent.filter((body) => body.includes("瀏覽器空間滿了"));
  await expect.poll(() => full().length).toBe(1);
  expect(full()[0]).toMatch(/"total":\d{6,}/);
  expect(full()[0]).not.toMatch(/秘密/);
});

test("一般的錯誤回報：看得到按過按鈕，看不到按鈕說明裡的班級名稱", async ({ page }) => {
  const sent = await envelopes(page);
  await page.addInitScript(() => localStorage.setItem("class-rosters", JSON.stringify({ state: { rosters: [{ id: "a", title: "秘密班級", names: ["甲"], updatedAt: 1 }] }, version: 0 })));
  await page.goto("/my/rosters");
  await page.getByRole("button", { name: "刪除秘密班級" }).click();
  await page.evaluate(() => void setTimeout(() => { throw new Error("測試用的錯誤"); }));
  const errors = () => sent.filter((body) => body.includes("測試用的錯誤"));
  await expect.poll(() => errors().length).toBeGreaterThan(0);
  expect(errors()[0]).toContain("[aria-label]");
  await page.waitForTimeout(6_000); // 錄影與效能紀錄晚一點才送
  expect(sent.filter((body) => body.includes("秘密班級"))).toEqual([]);
});
