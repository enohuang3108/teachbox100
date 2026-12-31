import { expect, test, type Page } from "@playwright/test";
import { withoutScene } from "./without-webgl";

// 3D 一直在動，軟體算圖會慢到按鈕等不到穩定；本機用真的 GPU
if (process.platform === "darwin") test.use({ launchOptions: { args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] } });

async function start(page: Page) {
  await page.goto("/draw/wheel", { waitUntil: "domcontentloaded" });
  await page.getByRole("textbox", { name: "名單，一行一個" }).fill("小明\n小華");
  await page.getByRole("button", { name: "開始", exact: true }).click();
}

async function spinOnce(page: Page) {
  await page.getByRole("button", { name: "旋轉", exact: true }).click();
  // 名字只給報讀軟體，畫面上看指針與紀錄
  await expect(page.getByRole("status").filter({ hasText: /^(小明|小華)$/ })).toHaveCount(1, { timeout: 15_000 });
  await expect(page.getByText("抽到了")).toHaveCount(0);
}

async function showRecord(page: Page) {
  const show = page.getByRole("button", { name: "顯示記錄" });
  if (await show.isVisible()) await show.click();
  return page.getByRole("complementary", { name: "已抽出的名單" }).locator("li");
}

test("抽籤轉盤轉完會顯示名單中的結果；中途看設定再繼續，紀錄還在，改了名單才重新開始", async ({ page }) => {
  test.slow();
  await start(page);
  await spinOnce(page);
  await expect(await showRecord(page)).toHaveCount(1);

  const names = page.getByRole("textbox", { name: "名單，一行一個" });
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await names.fill("小美\n小強");
  await page.getByRole("button", { name: "不改了，繼續" }).click();
  await expect(await showRecord(page)).toHaveCount(1);

  await page.getByRole("button", { name: "設定", exact: true }).click();
  await expect(names).toHaveValue("小明\n小華");
  await names.fill("小美\n小強");
  await page.getByRole("dialog").getByRole("button", { name: "重新開始", exact: true }).click();
  await expect(await showRecord(page)).toHaveCount(0);
});

test("畫不出 3D 時，抽籤轉盤照樣轉得出結果", async ({ page }) => {
  await withoutScene(page);
  await start(page);
  await expect(page.getByRole("button", { name: "轉動轉盤" })).toBeVisible();
  await spinOnce(page);
});

test("在抽籤島點轉盤就進設定，按上一頁回到島", async ({ page }) => {
  await page.goto("/draw");
  const tag = page.getByRole("navigation", { name: "選一種" }).getByRole("link", { name: "抽籤轉盤" });
  await tag.click();
  await expect(page.getByRole("textbox", { name: "名單，一行一個" })).toBeVisible();
  await expect(page).toHaveURL(/\/draw\/wheel$/);
  await page.goBack();
  await expect(tag).toBeVisible();
  await expect(page.locator("main canvas")).toBeVisible();
});
