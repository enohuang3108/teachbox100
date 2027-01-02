import { expect, test } from "@playwright/test";

test("PAYUNi 開通前頂列不放「支持專案」；分享連結與回饋在手機縮短，名稱不變", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "使用分享連結", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "使用回饋", exact: true })).toBeVisible();
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.getByRole("link", { name: "支持專案" })).toHaveCount(0);
  }
});

// 只驗畫面怎麼接：金額、簽章、付款結果在 lib/payuni.test.ts、lib/sponsor-store.test.ts、app/api/sponsor/route.test.ts
test("選杯數、留名字，帶著伺服器給的表單到付款頁", async ({ page }) => {
  let sent: unknown, paid: URLSearchParams | undefined;
  await page.route("**/api/sponsor/checkout", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({ json: { action: "/fake-pay", fields: { MerID: "SHOP1", EncryptInfo: "sealed" } } });
  });
  await page.route("**/fake-pay", (route) => {
    paid = new URLSearchParams(route.request().postData() ?? "");
    return route.fulfill({ contentType: "text/html; charset=utf-8", body: "<h1>付款頁</h1>" });
  });

  await page.goto("/sponsor");
  await page.getByRole("radio", { name: /^5 杯/ }).check();
  await page.getByLabel(/贊助者/).fill("小雨老師");
  await page.getByRole("button", { name: "贊助 250 元" }).click();

  await expect(page.getByRole("heading", { name: "付款頁" })).toBeVisible();
  expect(sent).toEqual({ cups: 5, name: "小雨老師" });
  expect(Object.fromEntries(paid!)).toEqual({ MerID: "SHOP1", EncryptInfo: "sealed" });
});

test("付款頁連不上時講清楚沒有扣款，可以再按一次", async ({ page }) => {
  await page.route("**/api/sponsor/checkout", (route) => route.fulfill({ status: 503, json: { error: "unavailable" } }));
  await page.goto("/sponsor");
  await page.getByRole("button", { name: "贊助 50 元" }).click();
  await expect(page.getByText("現在連不上付款頁，請稍後再試。還沒有扣款。")).toBeVisible();
  await expect(page.getByRole("button", { name: "贊助 50 元" })).toBeEnabled();
});

test("固定的字都在這兩頁專用的小字型裡，不會先用系統字再跳", async ({ browser }) => {
  // service worker 會在背景抓完整字型；擋掉它，只看這一頁自己要的
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  await page.goto("/sponsor");
  await page.evaluate(() => document.fonts.ready);
  const missing = await page.evaluate(() => {
    const small = [...document.fonts].filter((f) => f.family.replace(/"/g, "") === "TeachBox Text" && f.display === "block" && f.status === "loaded");
    const ranges = small.flatMap((f) => f.unicodeRange.split(",").map((r) => r.trim().slice(2).split("-").map((n) => parseInt(n, 16))));
    // 表單與頂列，只算看得到的
    const shown = [...document.querySelectorAll<HTMLElement>("form, header, .fixed")].filter((e) => e.getClientRects().length > 0);
    const text = shown.map((e) => e.innerText).join("");
    return [...new Set(text)].filter((c) => c.trim() && !ranges.some(([a, b = a]) => c.codePointAt(0)! >= a && c.codePointAt(0)! <= b));
  });
  // 改了文字就重跑 uv run scripts/sponsor/font.py
  expect(missing).toEqual([]);
  await context.close();
});
