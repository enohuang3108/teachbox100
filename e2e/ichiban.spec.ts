import { expect, test } from "@playwright/test";
import { DRAW_PATH, withoutScene } from "./draw-path";

// 3D 一直在動，軟體算圖會慢到按鈕等不到穩定；本機用真的 GPU
if (process.platform === "darwin") test.use({ launchOptions: { args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] } });

test("設定獎項內容後，撕開票券會顯示兩行設定值", async ({ page }) => {
  await page.goto(`${DRAW_PATH}/ichiban`);
  const prizeList = page.getByLabel("一番賞獎項");

  // Radix Select 不是原生 <select>：點開再選
  await page.getByRole("combobox", { name: "第 1 張籤的獎項" }).click();
  await page.getByRole("option", { name: "A賞", exact: true }).click();
  await page
    .getByRole("textbox", { name: "第 1 張籤的內容" })
    .fill("客製化禮物");
  await page.getByRole("spinbutton", { name: "第 1 張籤的數量" }).fill("4");
  await page.getByRole("button", { name: "開始", exact: true }).click();
  await expect(prizeList.getByText("共 10 張")).toBeVisible();
  await expect(prizeList.getByText("4 / 4")).toBeVisible();

  await page.getByRole("button", { name: "第 1 張籤", exact: true }).press("Enter");
  await page.getByRole("button", { name: "直接揭曉" }).click();
  // 籤池是隨機洗牌，抽到哪一賞不固定，只驗證「抽中X賞：內容」的格式
  await expect(page.locator("output")).toHaveText(/^抽中[A-M]賞：\S+$/);
  await expect(page.locator("output")).not.toContainText("。", {
    timeout: 2_000,
  });

  // 抽走的那一格空著，其他籤還在原位
  await page.getByRole("button", { name: "確認" }).click();
  await expect(page.getByRole("button", { name: "第 2 張籤", exact: true })).toBeAttached();
  await expect(page.getByRole("button", { name: "第 1 張籤", exact: true })).toHaveCount(0);
});

test("點攤子上的籤會拿到畫面前，返回就放回去", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${DRAW_PATH}/ichiban`);
  await page.getByRole("button", { name: "開始", exact: true }).click();
  const tear = page.getByRole("button", { name: "按住一番賞票券，從左往右撕開封條" });
  const { width, height } = page.viewportSize()!;
  // 3D 還在載入時點了沒反應，點到有為止
  await expect(async () => {
    for (const y of [0.5, 0.53]) if (!(await tear.isVisible())) await page.mouse.click(width * 0.5, height * y);
    await expect(tear).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.getByRole("button", { name: "返回" }).click();
  await expect(tear).toBeHidden();
  await expect(page.getByRole("list", { name: "攤子上的籤" }).getByRole("button")).toHaveCount(7);
});

test("拿不到 WebGL 也能選籤、看結果", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto(`${DRAW_PATH}/ichiban`);
  await page.getByRole("button", { name: "開始", exact: true }).click();
  await page.getByRole("button", { name: "第 2 張籤", exact: true }).click();
  await page.getByRole("button", { name: "直接揭曉" }).click();
  await expect(page.locator("output")).toBeVisible();
});

test("畫不出 3D 的瀏覽器（兩版各自的條件）也能選籤、看結果", async ({ page }) => {
  await withoutScene(page);
  await page.goto(`${DRAW_PATH}/ichiban`);
  await page.getByRole("button", { name: "開始", exact: true }).click();
  await page.getByRole("button", { name: "第 2 張籤", exact: true }).click();
  await page.getByRole("button", { name: "直接揭曉" }).click();
  await expect(page.locator("output")).toBeVisible();
});

test("會撕開的票抓不到時改用文字版，還是抽得完", async ({ page }) => {
  await page.route("**/ichiban-crayon.glb", (route) => route.abort());
  await page.goto(`${DRAW_PATH}/ichiban`);
  await page.getByRole("button", { name: "開始", exact: true }).click();
  await expect(page.locator("[data-draw-stage] canvas")).toHaveCount(0, { timeout: 20_000 });
  await page.getByRole("button", { name: "第 2 張籤", exact: true }).click();
  await page.getByRole("button", { name: "直接揭曉" }).click();
  await expect(page.locator("output")).toBeVisible();
});

test("一番賞主畫面不會超出視窗寬度", async ({ page }) => {
  await page.goto(`${DRAW_PATH}/ichiban`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "開始", exact: true }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
