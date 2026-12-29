import { expect, test, type Page } from "@playwright/test";
import { withoutScene } from "./without-webgl";

const notice = (page: Page) => page.getByRole("complementary", { name: "網站改名" });
const mark = (page: Page) => page.evaluate(() => localStorage.getItem("renamed-notice"));

test.beforeEach(async ({ page }) => {
  await page.clock.setSystemTime(new Date("2027-01-05T09:00:00+08:00"));
});

test("以前來過的老師：單元頁不跳，首頁通知改名，按「知道了」就不再出現", async ({ page, context }) => {
  test.slow();
  await withoutScene(page);
  // 舊版留下來的設定：只在還沒有任何東西時放一次，重新整理不會重來
  await context.addInitScript(() => {
    if (localStorage.length === 0) localStorage.setItem("practiceSound", "off");
  });
  await page.goto("/timer");
  await expect.poll(() => mark(page)).toBe("show");
  await expect(notice(page)).toHaveCount(0);

  await page.goto("/");
  await expect(notice(page)).toContainText("教學箱子");
  // 不能擋住主要按鈕
  await page.getByRole("link", { name: "找教具" }).last().click({ trial: true });
  await notice(page).getByRole("button", { name: "知道了" }).click();
  await expect(notice(page)).toHaveCount(0);

  await page.reload();
  await expect.poll(() => mark(page)).toBe("seen");
  await expect(notice(page)).toHaveCount(0);
});

test("第一次來的人不通知，之後再來也不會", async ({ page }) => {
  await withoutScene(page);
  await page.goto("/");
  await expect.poll(() => mark(page)).toBe("seen");
  await page.reload();
  await expect(notice(page)).toHaveCount(0);
});
