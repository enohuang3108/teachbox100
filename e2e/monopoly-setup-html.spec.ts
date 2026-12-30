import { expect, test, type Page } from "@playwright/test";

// 大富翁的設定卡寫在 HTML 裡（lib/setup-boot.ts）：React 還沒到就看得到，老師存過的不會先閃一下預設的
const CHUNKS = "**/_next/static/chunks/**";
const card = (page: Page) => page.locator("[data-setup-card]");

/** 擋住頁面的程式，回傳放行 */
async function hold(page: Page) {
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(CHUNKS, async (route) => {
    await gate;
    await route.continue().catch(() => {});
  });
  return release;
}

test("程式還沒到，設定卡就在畫面裡；這時按的開始，程式到了會補按", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (/hydrat|Minified React/i.test(message.text())) errors.push(message.text()); });
  const release = await hold(page);
  await page.goto("/monopoly", { waitUntil: "commit" });
  await expect(card(page).getByText("示範題庫", { exact: true })).toBeVisible();
  await expect(card(page).getByText("登入 Google 同步教材")).toBeVisible();
  await card(page).getByRole("button", { name: "玩家", exact: true }).click();
  await card(page).getByRole("button", { name: "開始遊戲", exact: true }).click();
  await expect(card(page)).toBeVisible();
  release();
  await expect(page.getByRole("button", { name: "擲骰子", exact: true })).toBeVisible({ timeout: 20_000 });
  // 退場動畫播完才拿掉；CPU 畫 3D 又搶資源時不只 5 秒
  await expect(card(page)).toHaveCount(0, { timeout: 20_000 });
  expect(errors).toEqual([]);
});

test("這台存過題庫：先蓋住，不會先看到只有示範題庫的清單", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("question-banks", JSON.stringify({ state: { banks: [{ id: "b1", title: "自然第一課", questions: [{ id: "q", type: "boolean", text: "太陽是恆星", answer: "是" }], off: [], updatedAt: 1 }] }, version: 0 })));
  const release = await hold(page);
  await page.goto("/monopoly", { waitUntil: "commit" });
  await expect(card(page).getByRole("button", { name: "開始遊戲", exact: true })).toBeVisible();
  await expect(card(page).getByText("示範題庫", { exact: true })).toBeHidden();
  release();
  await expect(card(page).getByText("自然第一課")).toBeVisible();
  await expect(card(page).getByText("示範題庫", { exact: true })).toBeVisible();
});

test("玩到一半重新整理：設定卡從頭到尾不出現，直接接著玩", async ({ page }) => {
  await page.goto("/monopoly");
  await card(page).getByRole("button", { name: "開始遊戲", exact: true }).click();
  await expect(page.getByRole("button", { name: "擲骰子", exact: true })).toBeVisible({ timeout: 20_000 });
  await page.addInitScript(() => {
    const w = window as { seen?: boolean };
    const look = () => {
      if (document.querySelector<HTMLElement>("[data-setup-card]")?.offsetWidth) w.seen = true;
      requestAnimationFrame(look);
    };
    look();
  });
  await page.reload();
  await expect(page.getByRole("button", { name: "擲骰子", exact: true })).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => (window as { seen?: boolean }).seen)).toBeUndefined();
});
