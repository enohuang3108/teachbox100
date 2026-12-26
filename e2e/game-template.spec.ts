import { expect, test, type Page } from "@playwright/test";
import { openSetup } from "./open-setup";

// GamePageTemplate 的共用合約：進頁就是設定卡 → 出題（沒有頂列、圓鈕浮在場景上）→ 離開要確認才回設定頁
const pages = [
  "/coin/equivalent",
  "/coin/value",
  "/coin/pay",
  "/coin/buy",
  "/coin/change",
  "/clock/current-time",
];

for (const path of pages) {
  test(`${path} 設定卡按開始練習就出題，離開要確認`, async ({ page }) => {
    await openSetup(page, path);
    await expect(page.getByRole("button", { name: "設定", exact: true })).toHaveCount(0);
    await page.getByRole("dialog").getByRole("button", { name: "開始練習", exact: true }).click();

    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("region", { name: "練習題目" })).toBeVisible();
    await expect(page.getByRole("button", { name: "換一題", exact: true })).toBeVisible();
    // 練習沒有一局、不計時
    await expect(page.getByRole("button", { name: "重新開始", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "暫停", exact: true })).toHaveCount(0);

    // 聲音開關記在這台裝置
    await page.getByRole("button", { name: "聲音設定", exact: true }).click();
    await page.getByRole("button", { name: "關閉音效", exact: true }).click();
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => localStorage.getItem("practiceSound"))).toBe("false");

    await page.getByRole("button", { name: "離開", exact: true }).click();
    await page.getByRole("dialog", { name: "要離開練習嗎？" }).getByRole("button", { name: "離開", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("button", { name: "開始練習", exact: true })).toBeVisible();
  });
}

const PASSWORD_PATH = "/ultimate-password";

/** 終極密碼：用鍵盤選洞（不經滑鼠點擊的拉近），石頭浮上去後按「放進」 */
async function placeStone(page: Page, n: number) {
  const hole = page.getByRole("group", { name: "石台上的洞" }).getByRole("button", { name: `${n} 號洞`, exact: true });
  await expect(hole).toBeEnabled(); // 答對的回饋演完才能選洞；還停用時 focus 不會生效
  await hole.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: `放進 ${n} 號洞`, exact: true }).click();
}

test("/ultimate-password 先選題庫與難度，再答題縮小範圍並顯示答案", async ({ page }) => {
  await page.addInitScript(() => {
    Math.random = () => 0.11;
    // 語音播放由 question-reading.spec.ts 驗證，這裡只走先答題再解鎖的流程。
    localStorage.setItem("question-speech", JSON.stringify({ state: { reading: false }, version: 0 }));
  });
  await page.goto(PASSWORD_PATH, { waitUntil: "domcontentloaded" });
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/ultimate-password$/,
  );
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("要用哪份題庫？")).toBeVisible();
  await dialog.getByRole("button", { name: "遊戲設定", exact: true }).click();
  await expect(dialog.getByText("題目要多難？")).toBeVisible();
  await dialog.getByRole("button", { name: "開始遊戲" }).click();
  await expect(page.getByRole("region", { name: "全班題目" }).getByRole("heading", { name: "質數 13 大於 10 且小於 20。" })).toBeVisible();
  await expect(page.getByText("目前密碼範圍：1 到 100")).toBeVisible();
  await page.getByRole("button", { name: "是", exact: true }).click();
  await expect(page.getByRole("status", { name: "答對了！正確答案：是" })).toBeVisible();
  await expect(page.getByText("正確答案：是")).toBeVisible();
  await expect(page.getByText("答對了，來猜密碼！")).toBeVisible();
  // 不替學生預選洞：答對後還沒有「放進」鈕
  await expect(page.getByRole("button", { name: /^放進/ })).toHaveCount(0);
  await placeStone(page, 50);
  await expect(page.getByRole("status", { name: "沒猜中，密碼在 1 到 49 之間" })).toBeVisible();
  await expect(page.getByText("目前密碼範圍：1 到 49")).toBeVisible();
  await expect(page.getByText("正確答案：是")).toHaveCount(0);
  await page.getByRole("button", { name: "是", exact: true }).click();
  // 範圍外的洞照樣能放；猜錯的石頭留在 50 號洞，那洞不能再放
  const holes = page.getByRole("group", { name: "石台上的洞" });
  await expect(holes.getByRole("button", { name: "51 號洞" })).toBeEnabled();
  await expect(holes.getByRole("button", { name: "50 號洞，已經放了石頭" })).toBeDisabled();
  // 鍵盤只停在選到的洞，方向鍵換洞，Home 跳到最小的洞
  await holes.getByRole("button", { name: "25 號洞" }).focus();
  await page.keyboard.press("Home");
  for (let i = 0; i < 11; i++) await page.keyboard.press("ArrowRight");
  await expect(holes.getByRole("button", { name: "12 號洞" })).toHaveAttribute("aria-pressed", "true");
  await expect(holes.getByRole("button", { name: "12 號洞" })).toBeFocused();
  await page.getByRole("button", { name: "放進 12 號洞", exact: true }).click();
  await expect(page.getByText("破解成功！", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "質數 13 大於 10 且小於 20。" })).toHaveCount(0);
  await page.getByRole("button", { name: "再玩一局" }).click();
  await expect(page.getByText("目前密碼範圍：1 到 100")).toBeVisible();
});

test("/ultimate-password 答錯題目先揭曉正解，再換題", async ({ page }) => {
  await page.addInitScript(() => { Math.random = () => 0.11; });
  await page.goto(PASSWORD_PATH, { waitUntil: "domcontentloaded" });
  await page.getByRole("dialog").getByRole("button", { name: "開始遊戲" }).click();
  await page.getByRole("button", { name: "否", exact: true }).click();
  await expect(page.getByRole("status", { name: "答錯了，正確答案：是" })).toBeVisible();
  await expect(page.getByRole("button", { name: "是", exact: true })).toBeVisible();
});

test("/ultimate-password 重新整理後接著玩，密碼與範圍都還在", async ({ page }) => {
  await page.addInitScript(() => { Math.random = () => 0.11; });
  await page.goto(PASSWORD_PATH, { waitUntil: "domcontentloaded" });
  await page.getByRole("dialog").getByRole("button", { name: "開始遊戲" }).click();
  await page.getByRole("button", { name: "是", exact: true }).click();
  await placeStone(page, 50);
  await expect(page.getByText("目前密碼範圍：1 到 49")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("目前密碼範圍：1 到 49")).toBeVisible();
  await page.getByRole("button", { name: "是", exact: true }).click();
  await expect(page.getByText("答對了，來猜密碼！")).toBeVisible();
  await page.reload();
  await expect(page.getByText("點一個洞，石頭會浮在上面")).toBeVisible();

  await page.getByRole("button", { name: "重新開始", exact: true }).click();
  await page.getByRole("dialog", { name: "要重新開始嗎？" }).getByRole("button", { name: "重新開始", exact: true }).click();
  await expect(page.getByText("目前密碼範圍：1 到 100")).toBeVisible();
});

test("/ultimate-password 關閉分頁後清空局面，保留老師設定", async ({ page, context }) => {
  await context.addInitScript(() => { Math.random = () => 0.11; });
  await page.goto(PASSWORD_PATH, { waitUntil: "domcontentloaded" });
  const setup = page.getByRole("dialog");
  await setup.getByRole("button", { name: "遊戲設定", exact: true }).click();
  await setup.getByRole("radio", { name: "普通以下" }).click();
  await setup.getByRole("button", { name: "開始遊戲" }).click();
  await page.getByRole("button", { name: "12", exact: true }).click();
  await placeStone(page, 50);
  await expect(page.getByText("目前密碼範圍：1 到 49")).toBeVisible();
  await page.close();

  const newPage = await context.newPage();
  await newPage.goto(PASSWORD_PATH, { waitUntil: "domcontentloaded" });
  await newPage.getByRole("dialog").getByRole("button", { name: "遊戲設定", exact: true }).click();
  await expect(newPage.getByRole("dialog").getByRole("radio", { name: "普通以下" })).toBeChecked();
  await newPage.getByRole("dialog").getByRole("button", { name: "開始遊戲" }).click();
  await expect(newPage.getByText("目前密碼範圍：1 到 100")).toBeVisible();
});
