import { expect, test } from "@playwright/test";
import { openSetup } from "./open-setup";

test("說明與相關教具在伺服器的 HTML 裡，設定卡最後一個分頁打開就看得到", async ({ page, request }) => {
  const html = (await (await request.get("/quiz/cannon")).text()).replaceAll("<!-- -->", "");
  for (const text of ["關於「城堡戰」", "強化彈是什麼？", "相關教具", 'href="/quiz/territory"']) expect(html).toContain(text);

  await openSetup(page, "/quiz/cannon");
  const card = page.getByRole("dialog");
  const tabs = card.getByRole("navigation", { name: "設定步驟" }).getByRole("button");
  await expect(tabs.last()).toHaveText("說明");
  // 頁面載入時那一份換成卡片裡的，不會兩份
  await expect(page.getByText("關於「城堡戰」")).toHaveCount(1);
  await expect(page.getByText("關於「城堡戰」")).toBeHidden();
  // 開始前頂列不放「?」，說明只有一個入口
  await expect(page.getByRole("button", { name: "說明", exact: true })).toHaveCount(1);

  await tabs.last().click();
  await expect(card.getByRole("heading", { name: "關於「城堡戰」" })).toBeVisible();
  const related = card.getByRole("heading", { name: "相關教具" }).locator("+ ul").getByRole("link");
  await expect(related).toHaveCount(5);
  await expect(card.getByRole("button", { name: "開始比賽" })).toBeEnabled();

  await tabs.first().click();
  await expect(card.getByRole("heading", { name: "關於「城堡戰」" })).toBeHidden();
});

test("手機放得下四個分頁", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openSetup(page, "/quiz/cannon");
  const nav = page.getByRole("navigation", { name: "設定步驟" });
  expect(await nav.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});

test("開始後的設定沒有「說明」分頁，說明在圓鈕裡", async ({ page }) => {
  await openSetup(page, "/quiz/cannon");
  await page.getByRole("button", { name: "開始比賽" }).click();
  // 設定卡退場時還在，裡面也有一顆「說明」
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "說明", exact: true }).click();
  await expect(page.getByRole("heading", { name: "關於「城堡戰」" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "設定", exact: true }).click();
  const tabs = page.getByRole("navigation", { name: "設定步驟" }).getByRole("button");
  await expect(tabs.first()).toBeVisible();
  await expect(tabs.filter({ hasText: "說明" })).toHaveCount(0);
});
