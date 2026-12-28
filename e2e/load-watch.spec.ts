import { expect, test, type Page } from "@playwright/test";

// 頁面沒載入完整時，不靠主程式也送得到 Sentry。只在 production build 有：E2E_SERVER_MODE=production
const collect = async (page: Page) => {
  const bodies: string[] = [];
  await page.route(/sentry\.invalid\//, (route) => {
    bodies.push(route.request().postData() ?? "");
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  return () => bodies.filter((b) => b.includes('"feature":"page-load"'));
};

test("主程式 404：送出檔名與單元，畫面給重新載入，按了就好", async ({ page }) => {
  test.setTimeout(60_000);
  const sent = await collect(page);
  let broken = true;
  await page.route(/\/_next\/static\/chunks\/main-app[^/]*\.js/, (route) => (broken ? route.fulfill({ status: 404, body: "" }) : route.fallback()));
  await page.goto("/quiz/quest?from=class#setup=secret-names");
  const reload = page.getByRole("button", { name: "重新載入", exact: true });
  await expect(reload).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => sent().length).toBe(1);
  const [event] = sent();
  expect(event).toContain('"message":"Page did not start"');
  expect(event).toContain('"unit":"/quiz/quest"');
  expect(event).toMatch(/"file":"\/_next\/static\/chunks\/main-app[^"]*\.js","status":404/);
  // 網址的 # 後面是老師的設定，不送
  expect(event).not.toContain("secret-names");

  broken = false;
  await reload.click();
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: 20_000 });
  await expect(reload).toHaveCount(0);
});

test("正常打開不送、也不跳提示", async ({ page }) => {
  const sent = await collect(page);
  await page.goto("/timer");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(12_000);
  expect(sent()).toHaveLength(0);
  await expect(page.getByRole("button", { name: "重新載入", exact: true })).toHaveCount(0);
});
