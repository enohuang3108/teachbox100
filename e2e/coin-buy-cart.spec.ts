import { expect, test } from "@playwright/test";
import { openSetup } from "./open-setup";

test("桌機拖放、手機點選商品都加入購物車並更新總金額", async ({ page }, testInfo) => {
  await openSetup(page, "/coin/buy");
  await page.getByRole("dialog").getByRole("button", { name: "開始練習", exact: true }).click();
  const product = page.getByRole("button", { name: /^選擇商品：/ }).first();
  await expect(product).toBeVisible();
  const label = (await product.getAttribute("aria-label"))!;
  const match = label.match(/^選擇商品：(.+)，價格 (\d+) 元$/);
  expect(match).not.toBeNull();
  const [, name, price] = match!;
  const cart = page.getByRole("region", { name: "購物車放置區域" });
  if (testInfo.project.name === "mobile") {
    await product.tap();
  } else {
    await product.dragTo(cart);
  }
  await expect(cart.getByRole("button", { name: `拿出 ${name}`, exact: true })).toBeVisible();
  await expect(cart.getByText("總金額").locator("..")).toContainText(price);
});
