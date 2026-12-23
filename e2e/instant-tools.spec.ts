import { expect, test } from "@playwright/test";
import { openSetup } from "./open-setup";

test("計時器開始後可暫停，重設後回到可開始狀態", async ({ page }) => {
  await openSetup(page, "/timer");
  await page.getByRole("dialog").getByRole("button", { name: "開始", exact: true }).click();
  await expect(page.getByRole("button", { name: "暫停", exact: true })).toBeVisible();

  // 頂列與右下角各有一顆「重設」，做的事一樣
  await page.getByRole("button", { name: "重設", exact: true }).first().click();
  // 設定卡退場到一半時裡面也有一顆「開始」
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.locator("#game-stage").getByRole("button", { name: "開始", exact: true })).toBeVisible();
});

test("計分板點組別加分，切換分數步長後依新步長累加", async ({ page }) => {
  await openSetup(page, "/scoreboard");
  await page.getByRole("button", { name: "開始計分" }).click();
  const firstTeam = page.locator("[data-score-card]").first();

  await firstTeam.getByRole("button", { name: /第 1 組 加 1 分/ }).click();
  await expect(firstTeam.locator("[data-score-value]")).toHaveText("1");

  await page.getByRole("button", { name: "一次加減 1 分" }).click();
  await page.getByRole("menuitemradio", { name: "5 分" }).click();
  await firstTeam.getByRole("button", { name: /第 1 組 加 5 分/ }).click();
  await expect(firstTeam.locator("[data-score-value]")).toHaveText("6");
  await expect(firstTeam).toHaveAttribute("data-lead", "true");

  // 扣分只管下一格，扣完自己回到加分；點錯了可以復原
  await page.getByRole("button", { name: "扣分，下一格減 5 分" }).click();
  await firstTeam.getByRole("button", { name: /第 1 組 減 5 分/ }).click();
  await expect(firstTeam.locator("[data-score-value]")).toHaveText("1");
  await expect(firstTeam.getByRole("button", { name: /第 1 組 加 5 分/ })).toBeVisible();
  await page.getByRole("button", { name: "復原" }).click();
  await expect(firstTeam.locator("[data-score-value]")).toHaveText("6");

  // 重新開始先問；分數歸零
  await page.getByRole("button", { name: "重新開始", exact: true }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "重新開始", exact: true }).click();
  await expect(firstTeam.locator("[data-score-value]")).toHaveText("0");
});

test("噪音計被拒絕麥克風時，會給老師可採取行動的提示", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: () => Promise.reject(new DOMException("Denied", "NotAllowedError")) },
      configurable: true,
    });
  });
  await openSetup(page, "/noise");
  await page.getByRole("button", { name: "噓", exact: true }).click();

  await expect(page.getByRole("alert").filter({ hasText: "瀏覽器擋住了麥克風。" })).toBeVisible();
  // 還在設定頁，改好權限可以再按一次
  await expect(page.getByRole("button", { name: "噓", exact: true })).toBeEnabled();
});
