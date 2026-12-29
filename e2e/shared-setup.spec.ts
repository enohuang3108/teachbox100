import { expect, test } from "@playwright/test";
import { SETUP_PAGES, openSetup } from "./open-setup";
import { encodeFor } from "@/lib/share/units";
import { interceptShare, receiveShare } from "./share-link";
import { withoutScene } from "./without-webgl";

// 大富翁與九九乘法在下面，多驗改過的值
const units = [
  { path: "/draw/wheel", names: true },
  { path: "/draw/gacha", names: true },
  { path: "/draw/ichiban" },
  { path: "/memory" },
  { path: "/scoreboard" },
  { path: "/timer" },
  { path: "/quiz/territory" },
  { path: "/quiz/morris" },
  { path: "/quiz/quest" },
  { path: "/quiz/cannon" },
  { path: "/ultimate-password" },
  { path: "/rail-rush" },
] as const;

for (const unit of units) {
  test(`${unit.path} 的分享連結在新瀏覽器打開設定`, async ({ page, browser }) => {
    test.slow(); // 兩個瀏覽器各自載入一次場景
    const shared = await interceptShare(page);
    // 一進來就畫 3D 的頁，CPU 畫會卡到提示訊息過期才看得到
    const flat = SETUP_PAGES.includes(unit.path) || unit.path.startsWith("/draw/");
    if (flat) await withoutScene(page);
    await openSetup(page, unit.path);
    if ("names" in unit) {
      await page.getByRole("textbox", { name: "名單，一行一個" }).fill("小明\n小華");
    }

    const share = page.getByRole("button", { name: "分享課程", exact: true });
    // 設定視窗還沒開就問「看得到分享鈕嗎」會誤判；一番賞只有一站、3D 頁載入慢，最常撞到
    await expect(page.getByRole("dialog")).toBeVisible();
    for (let step = 0; step < 4 && !(await share.isVisible()); step++) {
      await page.getByRole("button", { name: "下一步", exact: true }).click();
    }
    await expect(share).toBeEnabled();
    await share.click();
    const shareLink = await shared(unit.path);
    // QR 掃到的就是這條連結
    await expect(page.getByRole("img", { name: "課程的 QR code" })).toHaveAttribute("data-join-url", /\/s\/\w{8}$/);

    const recipientContext = await browser.newContext();
    try {
      const recipient = await recipientContext.newPage();
      if (flat) await withoutScene(recipient);
      await receiveShare(recipient, shareLink);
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
  const shared = await interceptShare(page);
  await openSetup(page, "/multiplication");
  await page.getByRole("button", { name: "2 的乘法" }).click();
  await page.getByRole("button", { name: "題數", exact: true }).click();
  await page.getByRole("button", { name: "10 題" }).click();
  await page.getByRole("button", { name: "分享課程" }).click();
  const shareLink = await shared("/multiplication");

  const context = await browser.newContext();
  try {
    const recipient = await context.newPage();
    await withoutScene(recipient);
    await receiveShare(recipient, shareLink);
    await recipient.getByRole("dialog").waitFor();
    await expect(recipient.getByText("已載入分享連結", { exact: true })).toBeVisible();
    await expect(recipient.getByRole("button", { name: "2 的乘法" })).toHaveAttribute("aria-pressed", "false");
    await recipient.getByRole("button", { name: "題數", exact: true }).click();
    await expect(recipient.getByRole("button", { name: "10 題", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => recipient.url()).toBe(new URL("/multiplication", page.url()).toString());
  } finally {
    await context.close();
  }
});

test("大富翁的非預設玩家與骰子規則會傳到新瀏覽器", async ({ page, browser }) => {
  const shared = await interceptShare(page);
  await withoutScene(page);
  await openSetup(page, "/monopoly");
  await page.getByRole("button", { name: "玩家", exact: true }).click();
  await page.getByRole("textbox", { name: "第 1 位玩家名字" }).fill("星星隊");
  await page.getByRole("button", { name: "規則", exact: true }).click();
  await page.getByRole("radiogroup", { name: "骰子數量" }).getByRole("radio", { name: "1 顆" }).click();
  await page.getByRole("button", { name: "分享課程" }).click();
  const shareLink = await shared("/monopoly");

  const context = await browser.newContext();
  try {
    const recipient = await context.newPage();
    await withoutScene(recipient);
    await receiveShare(recipient, shareLink);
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

test("2026-12 以前發出去的完整連結照樣打得開", async ({ page }) => {
  await withoutScene(page);
  const hash = await encodeFor("multiplication", { tables: [3, 7], count: 10 });
  await page.goto(`/multiplication#${hash}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByText("已載入分享連結", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "2 的乘法" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("button", { name: "7 的乘法" })).toHaveAttribute("aria-pressed", "true");
});

test.describe("分享服務連不上", () => {
  // 打包版的 service worker 會接手第二次開頁的請求，page.route 攔不到
  test.use({ serviceWorkers: "block" });

  test("連結建不出來可以再試；打開時連不上也可以再試", async ({ page }) => {
    await withoutScene(page);
    let down = true;
    await page.route("**/api/share", (route) =>
      down ? route.fulfill({ status: 503 }) : route.fulfill({ json: { id: "abcdEFGH", expiresAt: Date.now() + 86_400_000 } }));
    await openSetup(page, "/multiplication");
    await page.getByRole("button", { name: "分享課程" }).click();
    await expect(page.getByText("連結沒有產生，請檢查網路再試一次")).toBeVisible();
    down = false;
    await page.getByRole("button", { name: "再試一次" }).click();
    await expect(page.getByRole("textbox", { name: "分享連結" })).toHaveValue(/\/s\/abcdEFGH$/);

    const hash = await encodeFor("multiplication", { tables: [3, 7], count: 10 });
    down = true;
    await page.route("**/api/share/abcdEFGH", (route) =>
      down ? route.fulfill({ status: 503 }) : route.fulfill({ json: { unit: "multiplication", hash, expiresAt: Date.now() + 86_400_000 } }));
    await page.goto("about:blank"); // 同一頁只換 hash 不會重新載入
    await page.goto("/multiplication#share=abcdEFGH");
    await expect(page.getByText("分享的設定沒有載入")).toBeVisible();
    expect(new URL(page.url()).hash).toBe("");
    down = false;
    await page.getByRole("button", { name: "再試一次" }).click();
    await expect(page.getByText("已載入分享連結", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "2 的乘法" })).toHaveAttribute("aria-pressed", "false");
  });
});
