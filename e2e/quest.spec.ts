import { expect as base, test, type Page } from "@playwright/test";
import { isLitePath, openSetup } from "./open-setup";

// QUEST_PATH=/quiz/quest-lite：同一套測試跑自己引擎的版本（實驗）
const QUEST_PATH = process.env.QUEST_PATH ?? "/quiz/quest";
const LITE = isLitePath(QUEST_PATH);
// 自己引擎的版本真的走過去、真的出招（three.js 版在 openSetup 關掉了 WebGL，馬上就到）：條件一樣，只是等久一點
const expect = LITE ? base.configure({ timeout: 20_000 }) : base;
if (LITE) test.describe.configure({ timeout: 90_000 });

// 基本流程用簡單題，兩招輪替。
const bank = (length: number) =>
  Array.from({ length }, (_, index) => ({
    id: `quest-${index}`,
    type: "choice",
    text: `測試題目 ${index + 1}`,
    options: ["正確", "錯誤"],
    answer: "正確",
    explanation: `解析 ${index + 1}`,
    difficulty: "easy",
  }));

async function seed(page: Page, monsters = 3, questions = bank(6)) {
  await page.addInitScript((questions) => {
    localStorage.setItem(
      "question-banks",
      JSON.stringify({
        state: { banks: [{ id: "quest-bank", title: "打怪測試", questions, off: [], updatedAt: 1 }] },
        version: 0,
      }),
    );
    localStorage.setItem(
      "quest-game",
      JSON.stringify({ state: { bankId: "quest-bank", cap: "hard", monsters: 3, hearts: 3, sound: false }, version: 2 }),
    );
  }, questions);
  // 設定頁就是單元頁：一進來設定卡就開著。three.js 版在這裡沒有 WebGL，只留怪物名字與血量
  await openSetup(page, QUEST_PATH);
  if (monsters === 6) {
    await page.getByRole("button", { name: "遊戲設定" }).click();
    await expect(page.getByText("怎麼打怪？")).toHaveCount(0);
    await expect(page.getByRole("radio", { name: "3 關" })).toBeChecked();
    await page.getByRole("radio", { name: "6 關" }).click();
  }
  await page.getByRole("button", { name: "開始闖關", exact: true }).click();
  return page.getByRole("button", { name: "開始挑戰", exact: true });
}

async function depart(page: Page, monsters = 3, questions = bank(6)) {
  const challenge = await seed(page, monsters, questions);
  await expect(challenge).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await expect(page.getByText("木柴蟹", { exact: true })).toHaveCount(0);
  await challenge.click();
}

const attack = (page: Page, name: string) => card(page).getByRole("button", { name });
const answer = async (page: Page, choice: "正確" | "錯誤", weapon?: string) => {
  if (weapon) await attack(page, weapon).click();
  else await card(page).getByRole("button", { name: /疾風斬|冰晶槍/, disabled: false }).first().click();
  await page.getByRole("button", { name: choice, exact: true }).click();
};
const proceed = (page: Page) => page.getByRole("button", { name: /^(下一題|往前走|挑戰 Boss|打核心)$/ }).click();
const card = (page: Page) => page.getByRole("region", { name: "勇者題目" });

test("等待挑戰時重新整理，按開始挑戰才會遇到第一隻怪", async ({ page }) => {
  const challenge = await seed(page);
  await expect(challenge).toBeVisible();
  await page.reload();
  await expect(challenge).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await challenge.click();
  await expect(card(page).getByRole("img", { name: "木柴蟹・剩 2 顆心" })).toBeVisible();
});

test("四招依難度出題，冷卻按鈕停用，換怪和重新整理都保留倒數", async ({ page }) => {
  await depart(page, 3, bank(2).map((q, i) => ({ ...q, difficulty: i ? "hard" : "normal" })));
  await expect(attack(page, "疾風斬")).toContainText("攻擊力 1");
  await expect(attack(page, "火隕石")).toContainText("攻擊力 2");
  await attack(page, "火隕石").click();
  await expect(card(page)).toContainText("測試題目 2");
  await page.getByRole("button", { name: "正確", exact: true }).click();
  await expect(card(page).getByRole("img", { name: "木柴蟹・剩 0 顆心" })).toBeVisible();
  await proceed(page);
  await page.reload();
  await expect(attack(page, "火隕石，冷卻剩 2 回合")).toBeDisabled();
  await attack(page, "冰晶槍").click();
  await expect(card(page)).toContainText("測試題目 1");
  await page.getByRole("button", { name: "正確", exact: true }).click();
  await expect(card(page).getByRole("img", { name: "黃葉樹精・剩 1 顆心" })).toBeVisible();
  await proceed(page);
  await expect(attack(page, "冰晶槍，冷卻剩 1 回合")).toBeDisabled();
  await expect(attack(page, "火隕石，冷卻剩 1 回合")).toBeDisabled();
  await answer(page, "錯誤", "落雷擊");
  await proceed(page);
  await expect(attack(page, "落雷擊，冷卻剩 2 回合")).toBeDisabled();
  await expect(attack(page, "冰晶槍")).toBeEnabled();
  await expect(attack(page, "火隕石")).toBeEnabled();
});

test("全是困難題時，兩招都在冷卻可休息一回合", async ({ page }) => {
  await depart(page, 3, bank(1).map((q) => ({ ...q, difficulty: "hard" })));
  await answer(page, "正確", "落雷擊");
  await proceed(page);
  await answer(page, "正確", "火隕石");
  await proceed(page);
  await attack(page, "休息 1 回合").click();
  await expect(attack(page, "落雷擊")).toBeEnabled();
  await expect(attack(page, "火隕石，冷卻剩 1 回合")).toBeDisabled();
});

test("闖關：答對扣怪物血、答錯扣心，心扣光從這一隻再挑戰", async ({ page }) => {
  await depart(page);
  await expect(page.getByText("第 1 / 3 隻")).toHaveCount(0);
  await answer(page, "正確");
  await expect(card(page)).toContainText("命中！木柴蟹扣 1 滴血");
  await expect(card(page).getByRole("img", { name: "木柴蟹・剩 1 顆心", exact: true })).toBeVisible();
  await proceed(page);

  await answer(page, "錯誤");
  await expect(card(page)).toContainText("答錯了，木柴蟹反擊！扣一顆心");
  await expect(card(page).getByRole("img", { name: "剩 2 顆心", exact: true })).toBeVisible();
  await proceed(page);
  await answer(page, "錯誤");
  await proceed(page);
  await answer(page, "錯誤");
  await expect(page.locator('[data-quest-result="lose"]')).toHaveText("闖關失敗");

  await page.getByRole("button", { name: "從這一隻再挑戰", exact: true }).click();
  await expect(card(page).getByRole("img", { name: "剩 3 顆心", exact: true })).toBeVisible();
  await expect(card(page).getByRole("img", { name: "木柴蟹・剩 2 顆心", exact: true })).toBeVisible();

  // 重新整理接著打
  await page.reload();
  await expect(card(page).getByRole("img", { name: "木柴蟹・剩 2 顆心", exact: true })).toBeVisible();
});

test("山岳巨人：先破護盾、再打核心，打光闖關成功", async ({ page }) => {
  test.slow();
  await depart(page, 6);
  for (const name of ["木柴蟹", "綿羊怪", "黃葉樹精", "水車怪", "小石精", "石門衛兵"]) {
    await expect(card(page).getByRole("img", { name: `${name}・剩 2 顆心`, exact: true })).toBeVisible();
    for (let hit = 0; hit < 2; hit++) {
      await answer(page, "正確");
      await proceed(page);
    }
  }
  await expect(card(page).getByRole("img", { name: "山岳巨人・護盾 3 顆", exact: true })).toBeVisible();
  for (let hit = 0; hit < 3; hit++) {
    await answer(page, "正確");
    await proceed(page);
  }
  await expect(card(page).getByRole("img", { name: "山岳巨人・剩 3 顆心", exact: true })).toBeVisible();
  for (let hit = 0; hit < 2; hit++) {
    await answer(page, "正確");
    await proceed(page);
  }
  await answer(page, "正確");
  // 先看石像崩塌，約 3.6 秒後才貼結果
  await expect(page.locator('[data-quest-result="win"]')).toHaveText("闖關成功！", { timeout: 10_000 });
});

/** 確定畫的是 3D，不是退成靜態圖：走到與打中的時間點才是引擎給的 */
async function expect3D(page: Page) {
  if (LITE) await expect.poll(() => page.evaluate(() => (window as { __engines?: Record<string, { drawn: boolean }> }).__engines?.quest?.drawn ?? false)).toBe(true);
  else await expect(page.locator("canvas[data-drawn]")).toBeAttached({ timeout: 20_000 });
  await expect(page.locator('img[src*="quest-valley"]')).toHaveCount(0);
}

test("3D：走到怪物面前才出題目框，打中才扣血，打倒再走向下一隻", async ({ page }) => {
  test.setTimeout(90_000);
  const slow = { timeout: 20_000 };
  const still: string[] = [];
  page.on("request", (r) => { if (r.url().includes("quest-valley")) still.push(r.url()); });
  await page.addInitScript((questions) => {
    localStorage.setItem("question-banks", JSON.stringify({ state: { banks: [{ id: "quest-bank", title: "打怪測試", questions, off: [], updatedAt: 1 }] }, version: 0 }));
    localStorage.setItem("quest-game", JSON.stringify({ state: { bankId: "quest-bank", cap: "hard", monsters: 3, hearts: 3, sound: false }, version: 2 }));
  }, bank(6));
  // 不走 openSetup：它會關掉 three.js 版的 WebGL
  await page.goto(QUEST_PATH, { waitUntil: "domcontentloaded" });
  await page.getByRole("dialog").waitFor(slow);
  await expect3D(page);
  await page.getByRole("button", { name: "開始闖關", exact: true }).click();
  await page.getByRole("button", { name: "開始挑戰", exact: true }).click();
  await page.waitForTimeout(1500);
  await expect(card(page)).toBeHidden();
  await expect(card(page).getByRole("img", { name: "木柴蟹・剩 2 顆心" })).toBeVisible(slow);
  await answer(page, "正確");
  await expect(card(page).getByRole("img", { name: "木柴蟹・剩 1 顆心" })).toBeVisible(slow);
  await proceed(page);
  await answer(page, "正確");
  await proceed(page);
  await page.waitForTimeout(1000);
  await expect(card(page)).toBeHidden();
  await expect(card(page).getByRole("img", { name: "黃葉樹精・剩 2 顆心" })).toBeVisible(slow);
  expect(still, "靜態備援圖只在畫不出 3D 時下載").toEqual([]);
});

test("自己引擎的版本拿不到 OffscreenCanvas（舊瀏覽器）：改用靜態山谷圖，照樣能打", async ({ page }) => {
  test.skip(!LITE, "只有用自己引擎的網址（QUEST_PATH=/quiz/quest-lite）才跑");
  await page.addInitScript(() => { delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).transferControlToOffscreen; });
  const challenge = await seed(page);
  await expect(page.locator('img[src*="quest-valley"]')).toBeVisible();
  await challenge.click();
  await answer(page, "正確");
  await expect(card(page).getByRole("img", { name: "木柴蟹・剩 1 顆心" })).toBeVisible();
});
