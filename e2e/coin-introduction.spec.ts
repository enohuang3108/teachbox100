import { expect, test, type Page } from "@playwright/test";
import { withoutScene } from "./without-webgl";

test("認識新臺幣一進來就看得到九種面額，每種都能翻面、看可以換成什麼", async ({ page }) => {
  await withoutScene(page); // 軟體算圖跑 3D 太慢；美術館的牆靠截圖驗收，說明卡兩邊共用。順便是舊瀏覽器（拿不到 OffscreenCanvas）的平面版
  await page.goto("/coin/introduction");
  await expect(page.getByRole("button", { name: "全螢幕" })).toBeVisible();
  await expect(page.locator("[data-flat]")).toBeVisible();

  for (const value of [1, 5, 10, 50, 100, 200, 500, 1000, 2000]) {
    await page.getByRole("button", { name: `${value} 元`, exact: true }).click();
    const dialog = page.getByRole("dialog", { name: `${value} 元介紹` });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: /^背面/ }).click();
    await expect(dialog.getByRole("button", { name: /^背面/ })).toHaveAttribute("aria-pressed", "true");
    await dialog.getByRole("button", { name: "關閉" }).click();
    await expect(dialog).toBeHidden();
  }
});

/** 九顆按鈕照掛法一排一排由上往下、每排由左到右，而且真的有大小；按名稱點驗不出按鈕疊到別張錢上 */
async function expectRows(page: Page, rows: number[][]) {
  await expect.poll(async () => {
    const boxes = await Promise.all(rows.flat().map(async (value) => ({ value, box: await page.getByRole("button", { name: `${value} 元`, exact: true }).boundingBox() })));
    if (boxes.some(({ box }) => !box || box.width < 40 || box.height < 40)) return "還沒擺好";
    const middle = (box: { y: number; height: number } | null) => box!.y + box!.height / 2;
    let rest = [...boxes].sort((a, b) => middle(a.box) - middle(b.box));
    return rows.map(({ length }) => {
      const row = rest.slice(0, length);
      rest = rest.slice(length);
      return row.sort((a, b) => a.box!.x - b.box!.x).map(({ value }) => value);
    });
  }).toEqual(rows);
}
const WIDE = [[1000, 2000], [100, 200, 500], [1, 5, 10, 50]], TALL = [[2000], [500, 1000], [100, 200], [1, 5, 10, 50]];

// 按鈕疊在 3D 裡的錢上面，位置由 worker 算好送來
test("認識新臺幣的 3D 展場裡，錢一進來就按得到", async ({ page }) => {
  await page.goto("/coin/introduction");
  await expect(page.locator("canvas[data-drawn]")).toBeAttached({ timeout: 30_000 });
  await expectRows(page, WIDE);
  await page.getByRole("button", { name: "50 元", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "50 元介紹" })).toBeVisible();
});

// 直的一排掛兩張、橫的掛三張，轉向時重新掛過，按鈕要跟著新的位置
test("認識新臺幣在手機上直著、轉橫，錢都按得到", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/coin/introduction");
  await expect(page.locator("canvas[data-drawn]")).toBeAttached({ timeout: 30_000 });
  await expectRows(page, TALL);
  await page.getByRole("button", { name: "2000 元", exact: true }).click();
  await page.getByRole("dialog", { name: "2000 元介紹" }).getByRole("button", { name: "關閉" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator("canvas[data-drawn]")).toHaveCount(1, { timeout: 30_000 });
  await expectRows(page, WIDE);
  await page.getByRole("button", { name: "100 元", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "100 元介紹" })).toBeVisible();
});

test("上課途中顯示卡被收走：換成平面的照片排，正在看的說明卡還在", async ({ page }) => {
  await page.goto("/coin/introduction");
  await expect(page.locator("canvas[data-drawn]")).toBeAttached({ timeout: 30_000 });
  await page.getByRole("button", { name: "50 元", exact: true }).click();
  await page.evaluate(() => (window as unknown as { __engines: Record<string, { worker: Worker }> }).__engines["coin-intro"].worker.postMessage({ type: "lose" }));
  await expect(page.locator("[data-flat]")).toBeVisible();
  const dialog = page.getByRole("dialog", { name: "50 元介紹" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "關閉" }).click();
  await page.getByRole("button", { name: "100 元", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "100 元介紹" })).toBeVisible();
});
