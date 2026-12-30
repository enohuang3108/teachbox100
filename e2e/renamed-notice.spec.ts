import { expect, test, type Page } from "@playwright/test";
import { withoutScene } from "./without-webgl";

const notice = (page: Page) => page.getByRole("dialog", { name: "TeachBox100 現在叫教學箱子" });
const mark = (page: Page) => page.evaluate(() => localStorage.getItem("renamed-notice"));

test.use({ storageState: { cookies: [], origins: [] } });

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
  await notice(page).getByRole("button", { name: "知道了" }).click();
  await expect(notice(page)).toHaveCount(0);

  await page.reload();
  await expect.poll(() => mark(page)).toBe("seen");
  await expect(notice(page)).toHaveCount(0);
});

test("通知裡的新東西點了直接過去，也算看過；按 Esc 一樣", async ({ page }) => {
  await withoutScene(page);
  await page.goto("/privacy");
  const show = () => page.evaluate(() => localStorage.setItem("renamed-notice", "show"));
  await show();
  await page.goto("/");
  await notice(page).getByRole("link", { name: /108 課綱題庫/ }).click();
  await expect(page).toHaveURL(/\/my\/shared$/);
  expect(await mark(page)).toBe("seen");

  await show();
  await page.goto("/");
  await expect(notice(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(notice(page)).toHaveCount(0);
  expect(await mark(page)).toBe("seen");
});

test("第一次來的人不通知，之後再來也不會", async ({ page }) => {
  await withoutScene(page);
  await page.goto("/");
  await expect.poll(() => mark(page)).toBe("seen");
  await page.reload();
  await expect(notice(page)).toHaveCount(0);
});
