import { expect, test, type Page } from "@playwright/test";
import { DRAW_PATH } from "./draw-path";
import { withoutScene } from "./without-webgl";

// 3D 一直在動，軟體算圖會慢到按鈕等不到穩定；本機用真的 GPU
if (process.platform === "darwin") test.use({ launchOptions: { args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] } });

// 彈珠會互相撞到，到底的時間不固定，tubes.ts 的 patience 保證會結束
const LIST = { name: "全部結果" };
const LANDED = { timeout: 30_000 };

/** 設定頁按開始，彈珠自己進管子，第一位出場亮名字，收掉後才能發射 */
async function begin(page: Page) {
  await page.getByRole("button", { name: "開始", exact: true }).click();
  const next = page.getByRole("button", { name: "爬下一位" });
  await expect(next).toBeDisabled();
  await expect(page.getByTestId("ladder-contestant")).toHaveAttribute("aria-label", /^第 1 位：/, { timeout: 15_000 });
  await expect(next).toBeDisabled();
  await expect(page.getByTestId("ladder-contestant")).toHaveCount(0, { timeout: 5_000 });
  await expect(next).toBeEnabled();
}

test("自訂結果：到底就揭曉那一個，全部到底後一行一行列出，每人對到不同結果", async ({ page }) => {
  test.slow();
  await page.goto(`${DRAW_PATH}/ladder`);
  await page.getByRole("textbox", { name: "名單，一行一個" }).fill("小明\n小華\n小美");
  await page.getByRole("button", { name: "結果", exact: true }).click();
  await page.getByRole("textbox", { name: "結果，一行一個" }).fill("掃地\n擦黑板");
  await expect(page.getByText("結果要跟名單一樣多（名單 3 個，結果 2 個）")).toBeVisible();
  await page.getByRole("textbox", { name: "結果，一行一個" }).fill("掃地\n擦黑板\n澆花");
  await begin(page);

  await page.getByRole("button", { name: "爬下一位" }).click();
  // 彈珠真的要滾下去：不會按了就有結果
  await page.waitForTimeout(1500);
  await expect(page.getByTestId("ladder-result")).toHaveCount(0);
  // 小明到底就知道結果，輪到小華；清單要等全部到底
  await expect(page.getByTestId("ladder-result")).toHaveText(/^小明 → (掃地|擦黑板|澆花)$/, LANDED);
  await expect(page.getByTestId("ladder-turn")).toHaveText("小華", LANDED);
  await expect(page.getByRole("dialog", LIST)).toHaveCount(0);
  await page.getByRole("button", { name: "同時進行" }).click();

  const rows = page.getByRole("dialog", LIST).getByRole("button", { name: /^看 .+ 的路線$/ });
  await expect(rows).toHaveCount(3, LANDED);
  const results = (await rows.allInnerTexts()).map((t) => t.split("\n").at(-1)!.trim());
  expect(results.sort()).toEqual(["掃地", "擦黑板", "澆花"].sort());

  // 點一行看那個人的路線，清單可以再打開
  await page.getByRole("button", { name: "看 小華 的路線" }).click();
  await expect(page.getByTestId("ladder-result")).toContainText("小華");
  await page.getByRole("button", { name: "看結果" }).click();
  await expect(page.getByRole("dialog", LIST)).toBeVisible();
});

test("拉彈簧：輕輕拉不會發射，拉到底放開就發射下一位", async ({ page }) => {
  test.slow();
  await page.goto(`${DRAW_PATH}/ladder`);
  await begin(page);
  const lever = page.getByRole("button", { name: "拉彈簧發射下一位" });
  await expect(lever).toBeEnabled({ timeout: 10_000 });
  const box = (await lever.boundingBox())!;
  const drag = async (distance: number) => {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.8);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.8 + distance, { steps: 5 });
    await page.mouse.up();
  };
  await drag(8);
  // 輕輕拉：還是輪到小明
  await page.waitForTimeout(800);
  await expect(page.getByTestId("ladder-turn")).toHaveText("小明");
  await drag(120);
  // 一次只發射一顆：小明到底後輪到小華
  await expect(page.getByTestId("ladder-turn")).toHaveText("小華", LANDED);
});

test("連按爬下一位，先出發的照樣滾完", async ({ page }) => {
  test.slow();
  await page.goto(`${DRAW_PATH}/ladder`);
  await page.getByRole("textbox", { name: "名單，一行一個" }).fill("小明\n小華\n小美");
  await page.getByRole("button", { name: "結果", exact: true }).click();
  await page.getByRole("textbox", { name: "結果，一行一個" }).fill("掃地\n擦黑板\n澆花");
  await begin(page);

  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "爬下一位" }).click();
  await expect(page.getByRole("dialog", LIST).getByRole("button", { name: /^看 .+ 的路線$/ })).toHaveCount(3, LANDED);
});

test("分組：同時進行後結果列出每一組，人數最多差一人", async ({ page }) => {
  test.slow();
  await page.goto(`${DRAW_PATH}/ladder`);
  await page
    .getByRole("textbox", { name: "名單，一行一個" })
    .fill(Array.from({ length: 7 }, (_, i) => `學生${i + 1}`).join("\n"));
  await page.getByRole("button", { name: "結果", exact: true }).click();
  await page.getByRole("tab", { name: "分組" }).click();
  await page.getByText("3 組", { exact: true }).click();
  await begin(page);

  await page.getByRole("button", { name: "同時進行" }).click();
  const rows = page.getByRole("dialog", LIST).getByRole("button", { name: /^看 .+ 的路線$/ });
  await expect(rows).toHaveCount(7, LANDED);
  const labels = (await rows.allInnerTexts()).map((t) => t.split("\n").at(-1)!.trim());
  const sizes = Object.values(Object.groupBy(labels, (l) => l)).map((g) => g!.length);
  expect(sizes.sort()).toEqual([2, 2, 3]);
});

test("畫不出 3D 時改用平面格子，爬過的路線留在板子上", async ({ page }) => {
  test.slow();
  await withoutScene(page);
  await page.goto(`${DRAW_PATH}/ladder`);
  await page.getByRole("button", { name: "開始", exact: true }).click();
  await page.getByRole("button", { name: "同時進行" }).click();
  await expect(page.getByRole("dialog", LIST).getByRole("button", { name: /^看 .+ 的路線$/ })).toHaveCount(6, LANDED);
  await expect(page.locator("polyline[data-route]")).toHaveCount(6);
});
