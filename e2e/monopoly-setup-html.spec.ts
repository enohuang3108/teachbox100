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
  // 同一組改選，只算最後選的；點字也算
  await card(page).getByText("依照題庫順序", { exact: true }).click();
  await card(page).getByText("隨機", { exact: true }).click();
  await card(page).getByText("依照題庫順序", { exact: true }).click();
  const start = card(page).locator("[data-setup-start]");
  // 連按只算一次，按了開始就不再收別的
  await start.click();
  await start.click();
  await page.getByRole("button", { name: "使用分享連結", exact: true }).click();
  await expect(start).toHaveAttribute("data-setup-pending", "");
  expect(await start.evaluate((el) => getComputedStyle(el, "::after").animationName)).toBe("spin");
  await expect(page.locator("[data-setup-pending]")).toHaveCount(3); // 「玩家」分頁、出題順序與開始
  await page.evaluate(() => {
    const w = window as { starts?: number };
    w.starts = 0;
    document.querySelector("[data-setup-start]")!.addEventListener("click", () => w.starts!++);
  });
  release();
  await expect(page.getByRole("button", { name: "擲骰子", exact: true })).toBeVisible({ timeout: 20_000 });
  // 退場動畫播完才拿掉；CPU 畫 3D 又搶資源時不只 5 秒
  await expect(card(page)).toHaveCount(0, { timeout: 20_000 });
  expect(await page.evaluate(() => (window as { starts?: number }).starts)).toBe(1);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("monopoly-game")!).state.game.settings.ordered)).toBe(true);
  await expect(page.locator("[data-setup-pending]")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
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

for (const [name, opened] of [
  ["編輯示範題庫", "題目"],
  ["搜尋共享題庫", "共享題庫"],
  ["使用分享連結", "分享連結"],
  ["存成課程", "存成課程"],
  ["登入", "登入 Google 同步教材"],
] as const)
  test(`程式還沒到就按「${name}」，程式到了會打開`, async ({ page }) => {
    const release = await hold(page);
    await page.goto("/monopoly", { waitUntil: "commit" });
    // 先按別的動作再改按這個：只開最後按的
    await page.getByRole("button", { name: "在瀏覽器出題", exact: true }).click();
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.locator("[data-setup-pending]")).toHaveCount(1);
    release();
    const layer = name === "登入" ? page.getByRole("menu") : page.getByRole("dialog").filter({ hasNot: page.locator("[data-setup-start]") });
    await expect(layer).toHaveCount(1, { timeout: 20_000 });
    await expect(layer).toContainText(opened);
    await expect(page.locator("[data-setup-pending]")).toHaveCount(0);
  });

test("程式還沒到就連按「分享課程」：視窗打開，連結只建一次", async ({ page }) => {
  let asked = 0;
  await page.route("**/api/share", async (route) => {
    asked++;
    await route.fulfill({ json: { id: "abcdEFGH", expiresAt: Date.now() + 86_400_000 } });
  });
  const release = await hold(page);
  await page.goto("/monopoly", { waitUntil: "commit" });
  const share = page.getByRole("button", { name: "分享課程", exact: true });
  await share.click();
  await share.click();
  await expect(share).toHaveAttribute("data-setup-pending", "");
  release();
  await expect(page.getByRole("dialog").filter({ hasText: "QR code" })).toHaveCount(1, { timeout: 20_000 });
  await expect(page.getByRole("dialog").filter({ hasText: "QR code" })).not.toContainText("連結沒有產生");
  await expect.poll(() => asked).toBe(1);
});

test("程式還沒到就按「我的教材」：是連結，直接換頁", async ({ page }) => {
  await hold(page);
  await page.goto("/monopoly", { waitUntil: "commit" });
  await page.getByRole("link", { name: "我的教材", exact: true }).click();
  await expect(page).toHaveURL(/\/my\/lessons$/);
});
