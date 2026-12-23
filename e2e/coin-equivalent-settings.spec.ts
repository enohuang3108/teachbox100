import { expect, test } from "@playwright/test";
import { openSetup } from "./open-setup";

test("金錢等值換算記住關閉的硬幣面額", async ({ page }) => {
  await openSetup(page, "/coin/equivalent");

  const coin = page.getByRole("dialog").getByRole("img", { name: "1元硬幣" }).locator("xpath=ancestor::button[1]");
  await coin.click();
  await expect(coin).toHaveClass(/grayscale/);
  await page.getByRole("dialog").getByRole("button", { name: "開始練習" }).click();

  await page.reload();
  await page.getByRole("dialog").waitFor();
  await expect(page.getByRole("dialog").getByRole("img", { name: "1元硬幣" }).locator("xpath=ancestor::button[1]")).toHaveClass(/grayscale/);
});

for (const [path, tray] of [["/coin/equivalent", "換出來的錢"], ["/coin/change", "找零盤"], ["/coin/value", null]] as const) {
  test(`手機畫不出 3D 時，${path} 的錢和盤子不會縮不見`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openSetup(page, path);
    await page.getByRole("dialog").getByRole("button", { name: "開始練習" }).click();
    const stage = page.locator("[data-practice-stage]");
    // 題目的錢是 DOM 裡的第一張，錢包在題目框裡、排在後面
    const money = stage.getByRole("img", { name: /硬幣|鈔票/ }).first();
    await expect.poll(async () => (await money.boundingBox())?.height ?? 0).toBeGreaterThan(30);
    if (tray) await expect.poll(async () => (await stage.getByRole("group", { name: tray }).boundingBox())?.height ?? 0).toBeGreaterThan(150);
  });
}
