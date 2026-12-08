import { expect, test } from "@playwright/test";
import { SETUP_PAGES, openSetup } from "./open-setup";
import { withoutWebGL } from "./without-webgl";

const units = [
  { path: "/monopoly" },
  { path: "/draw/wheel", names: true },
  { path: "/draw/gacha", names: true },
  { path: "/draw/ichiban" },
  { path: "/memory", start: "開始使用" },
  { path: "/multiplication", start: "開始使用" },
  { path: "/scoreboard", start: "開始使用" },
  { path: "/quiz/territory", start: "開始使用" },
  { path: "/quiz/morris", start: "開始使用" },
  { path: "/quiz/quest", start: "開始使用" },
  { path: "/quiz/cannon" },
  { path: "/ultimate-password", start: "開始使用" },
  { path: "/rail-rush" },
] as const;

for (const unit of units) {
  test(`${unit.path} 的完整分享連結在新瀏覽器打開設定`, async ({ page, browser }) => {
    test.slow(); // 兩個瀏覽器各自載入一次場景
    // 短連結由 API 測試保護；這裡只驗證完整連結與新瀏覽器的設定載入。
    await page.route("**/api/share", (route) => route.fulfill({ status: 503 }));
    // 一進來就畫 3D 的頁，CPU 畫會卡到提示訊息過期才看得到
    const flat = SETUP_PAGES.includes(unit.path) || unit.path.startsWith("/draw/");
    if (flat) await withoutWebGL(page);
    if (SETUP_PAGES.includes(unit.path)) await openSetup(page, unit.path);
    else {
      await page.goto(unit.path, { waitUntil: "domcontentloaded" });
      // 沒有介紹頁的單元，進頁面就是設定卡
      if ("start" in unit) await page.getByRole("button", { name: unit.start, exact: true }).click();
    }
    if ("names" in unit) {
      await page.getByRole("textbox", { name: "名單，一行一個" }).fill("小明\n小華");
    }

    const share = page.getByRole("button", { name: "分享設定", exact: true });
    // 設定視窗還沒開就問「看得到分享鈕嗎」會誤判；一番賞只有一站、3D 頁載入慢，最常撞到
    await expect(page.getByRole("dialog")).toBeVisible();
    for (let step = 0; step < 4 && !(await share.isVisible()); step++) {
      await page.getByRole("button", { name: "下一步", exact: true }).click();
    }
    await expect(share).toBeEnabled();
    await share.click();
    const long = page.getByRole("textbox", { name: "完整連結" });
    await expect(long).toHaveValue(/#.+/);
    const url = await long.inputValue();
    expect(url).toContain(`${unit.path}#`);

    const recipientContext = await browser.newContext();
    try {
      const recipient = await recipientContext.newPage();
      if (flat) await withoutWebGL(recipient);
      await recipient.goto(url, { waitUntil: "domcontentloaded" });
      // 跟 openSetup 一樣：機器忙時設定卡不只 5 秒才出現
      await recipient.getByRole("dialog").waitFor();
      await expect(recipient.getByText("已載入分享連結", { exact: true })).toBeVisible();
      await expect.poll(() => recipient.url()).toBe(new URL(unit.path, page.url()).toString());
    } finally {
      await recipientContext.close();
    }
  });
}

test("九九乘法的非預設範圍與題數會傳到新瀏覽器", async ({ page, browser }) => {
  await page.route("**/api/share", (route) => route.fulfill({ status: 503 }));
  await page.goto("/multiplication", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "開始使用" }).click();
  await page.getByRole("button", { name: "2 的乘法" }).click();
  await page.getByRole("button", { name: "下一步" }).click();
  await page.getByRole("button", { name: "10 題" }).click();
  await page.getByRole("button", { name: "分享設定" }).click();
  const long = page.getByRole("textbox", { name: "完整連結" });
  await expect(long).toHaveValue(/#.+/);
  const url = await long.inputValue();
  expect(url).toContain("/multiplication#");

  const context = await browser.newContext();
  try {
    const recipient = await context.newPage();
    await recipient.goto(url, { waitUntil: "domcontentloaded" });
    await expect(recipient.getByText("已載入分享連結", { exact: true })).toBeVisible();
    await expect(recipient.getByRole("button", { name: "2 的乘法" })).toHaveAttribute("aria-pressed", "false");
    await recipient.getByRole("button", { name: "下一步" }).click();
    await expect(recipient.getByRole("button", { name: "10 題", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => recipient.url()).toBe(new URL("/multiplication", page.url()).toString());
  } finally {
    await context.close();
  }
});

test("大富翁的非預設玩家與骰子規則會傳到新瀏覽器", async ({ page, browser }) => {
  await page.route("**/api/share", (route) => route.fulfill({ status: 503 }));
  await withoutWebGL(page);
  await openSetup(page, "/monopoly");
  await page.getByRole("button", { name: "玩家", exact: true }).click();
  await page.getByRole("textbox", { name: "第 1 位玩家名字" }).fill("星星隊");
  await page.getByRole("button", { name: "規則", exact: true }).click();
  await page.getByRole("radiogroup", { name: "骰子數量" }).getByRole("radio", { name: "1 顆" }).click();
  await page.getByRole("button", { name: "分享設定" }).click();
  const long = page.getByRole("textbox", { name: "完整連結" });
  await expect(long).toHaveValue(/#.+/);
  const url = await long.inputValue();
  expect(url).toContain("/monopoly#");

  const context = await browser.newContext();
  try {
    const recipient = await context.newPage();
    await withoutWebGL(recipient);
    await recipient.goto(url, { waitUntil: "domcontentloaded" });
    await expect(recipient.getByText("已載入分享連結", { exact: true })).toBeVisible();
    await recipient.getByRole("button", { name: "玩家", exact: true }).click();
    await expect(recipient.getByRole("textbox", { name: "第 1 位玩家名字" })).toHaveValue("星星隊");
    await recipient.getByRole("button", { name: "規則", exact: true }).click();
    await expect(recipient.getByRole("radiogroup", { name: "骰子數量" }).getByRole("radio", { name: "1 顆" })).toHaveAttribute("aria-checked", "true");
    await expect.poll(() => recipient.url()).toBe(new URL("/monopoly", page.url()).toString());
  } finally {
    await context.close();
  }
});
