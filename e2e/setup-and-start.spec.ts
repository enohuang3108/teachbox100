import { openSetup } from "./open-setup";
import { expect, test } from "@playwright/test";

test("翻牌配對以有效預設牌組開始，會顯示盤面並可翻兩張", async ({ page }) => {
  await page.goto("/memory");
  await page.getByRole("button", { name: "開始遊戲" }).click();

  const cards = page.getByRole("button", { name: "蓋著的牌" });
  await expect(cards).toHaveCount(8);
  await cards.first().click();
  await expect(cards).toHaveCount(7);
  await cards.first().click();
  await expect(cards).toHaveCount(6);
});

test("轉盤與扭蛋機以老師輸入的名單開始", async ({ page }) => {
  test.slow(); // 兩個含 3D 資源的頁面，共用一次測試逾時預算
  await page.goto("/draw/wheel", { waitUntil: "domcontentloaded" });
  await page.getByRole("textbox", { name: "名單，一行一個" }).fill("小明\n小華");
  await page.getByRole("button", { name: "開始", exact: true }).click();
  await expect(page.getByRole("button", { name: "旋轉", exact: true })).toBeVisible();

  await page.goto("/draw/gacha", { waitUntil: "domcontentloaded" });
  await page.getByRole("textbox", { name: "名單，一行一個" }).fill("小明\n小華");
  await page.getByRole("button", { name: "開始", exact: true }).click();
  await expect(page.getByRole("button", { name: "轉扭蛋", exact: true })).toBeVisible();
});

test("九九乘法選好範圍後開始，會出現第一題與四個答案", async ({ page }) => {
  test.slow(); // 正式版背景診斷服務短暫不可達時，不讓載入時間吃掉整個操作預算
  await page.route(/\/(?:ingest|monitoring)(?:\/|$|\?)/, (route) => route.fulfill({ status: 204 }));
  await openSetup(page, "/multiplication");
  await page.getByRole("button", { name: "開始練習", exact: true }).click();

  await expect(page.getByText("第 1 / 20 題・答對 0")).toBeVisible();
  await expect(page.locator(".quiz-enter").getByRole("button", { name: /^\d+$/ })).toHaveCount(4);
  const array = page.getByRole("img", { name: /^排列圖：每排 \d 隻羊，有 \d 排$/ });
  await expect(array).toBeVisible();

  // 排列圖可以關掉，不必重新開始
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await page.getByRole("switch", { name: /^顯示排列圖/ }).click();
  await page.getByRole("button", { name: "繼續練習", exact: true }).click();
  await expect(array).toHaveCount(0);
  await expect(page.getByText("第 1 / 20 題・答對 0")).toBeVisible();
});

test("大富翁設定頁直接開局，遊戲中開設定會停錶，改規則才要重新開始", async ({ page }) => {
  await openSetup(page, "/monopoly");
  const card = page.getByRole("dialog");
  await card.getByRole("button", { name: "開始遊戲", exact: true }).click();
  await expect(card).toBeHidden();
  const dice = page.getByRole("button", { name: "擲骰子", exact: true });
  await expect(dice).toBeEnabled();
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("monopoly-game")!).state);
  // 四個人預設四種顏色
  expect(new Set((await saved()).game.players.map((p: { color: string }) => p.color)).size).toBe(4);

  // 只改名字：接著玩，棋盤上換成新名字，暫停的時間不算
  await page.getByRole("button", { name: "設定", exact: true }).click();
  const before = (await saved()).game.startedAt;
  await card.getByRole("button", { name: "玩家", exact: true }).click();
  await card.getByRole("textbox", { name: "第 1 位玩家名字" }).fill("星星隊");
  await page.waitForTimeout(1200);
  await card.getByRole("button", { name: "繼續遊戲", exact: true }).click();
  await expect(card).toBeHidden();
  expect((await saved()).game.startedAt).toBeGreaterThanOrEqual(before + 1000);
  expect((await saved()).game.players[0].name).toBe("星星隊");

  // 改規則：不改了就回到原本的規則
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await card.getByRole("button", { name: "規則", exact: true }).click();
  await card.getByRole("radio", { name: "1 顆", exact: true }).click();
  await expect(card.getByRole("button", { name: "重新開始", exact: true })).toBeVisible();
  await card.getByRole("button", { name: "不改了，繼續", exact: true }).click();
  expect((await saved()).draftSettings.diceCount).toBe(2);

  // 重新整理接著玩，不回設定頁
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(dice).toBeEnabled();
  await expect(card).toBeHidden();

  // 暫停跟開設定一樣停錶，繼續時補回去
  const bar = page.locator("#game-stage > header");
  const started = (await saved()).game.startedAt;
  await bar.getByRole("button", { name: "暫停" }).click();
  await expect.poll(async () => (await saved()).pausedAt).not.toBeNull();
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "繼續遊戲" }).click();
  await expect.poll(async () => (await saved()).game.startedAt).toBeGreaterThanOrEqual(started + 1000);

  // 離開先確認：可以直接結算，也可以回設定頁
  await bar.getByRole("button", { name: "離開" }).click();
  const leave = page.getByRole("dialog", { name: "要離開這一局嗎？" });
  await leave.getByRole("button", { name: "直接結算" }).click();
  await expect(page.getByText("遊戲結束")).toBeVisible();
  await bar.getByRole("button", { name: "離開" }).click();
  await expect(leave.getByRole("button", { name: "直接結算" })).toHaveCount(0);
  await leave.getByRole("button", { name: "離開" }).click();
  await expect(card.getByRole("button", { name: "開始遊戲", exact: true })).toBeVisible();
  expect((await saved()).game).toBeNull();
});
