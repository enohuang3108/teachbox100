import { expect, test } from "@playwright/test";
import { openSetup } from "./open-setup";

test("右邊的時間滑桿跨越 12 點後，時針與題目時間前進一小時", async ({ page }) => {
  await openSetup(page, "/clock/current-time");
  await page.getByRole("dialog").getByRole("button", { name: "開始練習", exact: true }).click();
  const slider = page.getByRole("slider");
  await slider.focus();
  // 1439 → 往下 72 個 PageDown（Radix 一次 10 步）到 719，再 4 步到 11:55
  await slider.press("End");
  for (let i = 0; i < 72; i += 1) await slider.press("PageDown");
  for (let i = 0; i < 4; i += 1) await slider.press("ArrowDown");
  await expect(slider).toHaveAttribute("aria-valuenow", "715");

  const hands = page.locator("#clock > div");
  await expect.poll(async () => hands.nth(1).getAttribute("style")).toContain("rotate(330deg)");
  const hourBefore = await hands.nth(0).getAttribute("style");

  for (let i = 0; i < 10; i += 1) await slider.press("ArrowUp");
  await expect(slider).toHaveAttribute("aria-valuenow", "725");
  await expect.poll(async () => hands.nth(1).getAttribute("style")).toContain("rotate(30deg)");
  await expect.poll(async () => hands.nth(0).getAttribute("style")).not.toBe(hourBefore);
  await expect(page.locator("#clock")).toContainText("下午");
});

test("答錯不揭曉答案，留在同一題；答對才換題", async ({ page }) => {
  await openSetup(page, "/clock/current-time");
  await page.getByRole("dialog").getByRole("button", { name: "開始練習", exact: true }).click();
  const slider = page.getByRole("slider");
  await slider.focus();
  await slider.press("Home");
  for (let i = 0; i < 12; i += 1) await slider.press("PageDown");
  for (let i = 0; i < 6; i += 1) await slider.press("PageUp"); // 上午 1 點整
  await expect(slider).toHaveAttribute("aria-valuenow", "60");
  const right = page.getByRole("button", { name: "1 點", exact: true });
  await expect(right).toBeVisible();

  await page.getByRole("button", { name: /點/ }).filter({ hasNotText: /^[A-D]1 點$/ }).first().click();
  const wrong = page.getByRole("status", { name: /再看一次/ });
  await expect(wrong).toBeVisible();
  await expect(wrong).not.toContainText("1 點");
  await expect(wrong).toBeHidden();
  await expect(slider).toHaveAttribute("aria-valuenow", "60");

  await right.click();
  await expect(page.getByRole("status", { name: "答對了！現在是 上午 1 點" })).toBeVisible();
  await expect(slider).not.toHaveAttribute("aria-valuenow", "60");
});
