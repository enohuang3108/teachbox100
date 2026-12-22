import { expect, test, type Page } from "@playwright/test";
import { DRAW_PATH } from "./draw-path";
import { withoutScene } from "./without-webgl";

// 3D 一直在動，軟體算圖會慢到按鈕等不到穩定；本機用真的 GPU
if (process.platform === "darwin") test.use({ launchOptions: { args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] } });

async function start(page: Page) {
  await page.goto(`${DRAW_PATH}/gacha`, { waitUntil: "domcontentloaded" });
  await page.getByRole("textbox", { name: "名單，一行一個" }).fill("小明\n小華");
  await page.getByRole("button", { name: "開始", exact: true }).click();
}

/** 轉一顆、打開，回傳抽到的名字 */
async function drawOne(page: Page) {
  const result = page.getByTestId("gacha-result");
  await page.getByRole("button", { name: "轉扭蛋", exact: true }).click();
  await expect(page.getByRole("button", { name: "打開", exact: true })).toBeEnabled();
  await expect(result).toHaveCount(0);
  await page.getByRole("button", { name: "打開", exact: true }).click();
  await expect(result).toHaveText(/小明|小華/);
  return result.textContent();
}

test("轉出扭蛋、打開揭曉、抽過的不重複，抽完可以全部放回", async ({ page }) => {
  test.slow();
  await start(page);
  // 記錄預設收起，右下角的圓鈕打開才看得到
  const record = page.getByRole("complementary", { name: "已抽出的名單" });
  await expect(record).toHaveCount(0);

  const first = await drawOne(page);
  await page.getByRole("button", { name: "繼續抽", exact: true }).click();
  await page.getByRole("button", { name: "顯示記錄" }).click();
  await expect(record).toContainText("還剩 1 / 2 顆");
  await page.getByRole("button", { name: "隱藏記錄" }).click();

  const second = await drawOne(page);
  expect([first, second].sort()).toEqual(["小明", "小華"].sort());
  await page.getByRole("button", { name: "繼續抽", exact: true }).click();
  await expect(page.getByText("都抽完了")).toBeVisible();
  await expect(page.getByRole("button", { name: "轉扭蛋", exact: true })).toBeDisabled();

  await page.getByRole("button", { name: "全部放回", exact: true }).last().click();
  await expect(page.getByText("都抽完了")).toHaveCount(0);
  await page.getByRole("button", { name: "顯示記錄" }).click();
  await expect(record).toContainText("還剩 2 / 2 顆");
});

test("畫不出 3D 時，扭蛋機用文字顯示結果", async ({ page }) => {
  await withoutScene(page);
  await start(page);
  await drawOne(page);
  await expect(page.getByTestId("gacha-result")).toBeInViewport();
});

test("舊的抽籤機網址永久轉到扭蛋機", async ({ request }) => {
  const res = await request.get("/draw/lottery", { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers().location).toBe("/draw/gacha");
});
