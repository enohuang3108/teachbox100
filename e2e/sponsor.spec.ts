import { expect, test } from "@playwright/test";

test("金流審核中：首頁沒有任何進到贊助頁的連結，sitemap 也沒有；知道網址打得開", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.locator('a[href*="sponsor"]')).toHaveCount(0);
  await expect(page.getByText("支持專案")).toHaveCount(0);
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("sponsor");
  await page.goto("/sponsor");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("買杯咖啡支持專案");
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
