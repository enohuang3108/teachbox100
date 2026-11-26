import { expect, test } from "@playwright/test";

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

async function seed(page: import("@playwright/test").Page, questions: number, mode: "versus" | "coop") {
  await page.addInitScript(
    ({ questions, mode }) => {
      localStorage.setItem(
        "question-banks",
        JSON.stringify({
          state: { banks: [{ id: "quest-bank", title: "打怪測試", questions, off: [], updatedAt: 1 }] },
          version: 0,
        }),
      );
      localStorage.setItem(
        "quest-game",
        JSON.stringify({
          state: { bankId: "quest-bank", cap: "hard", mode, monsters: 3, hearts: 2, names: ["紅隊", "藍隊"], sound: false },
          version: 0,
        }),
      );
    },
    { questions: bank(questions), mode },
  );
  await page.goto("/quiz/quest", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "開始使用", exact: true }).click();
}

const pick = (page: import("@playwright/test").Page, team: "紅隊" | "藍隊", choice: string) =>
  page.getByRole("button", { name: `${team}選 ${choice}`, exact: true }).dispatchEvent("pointerdown", { button: 0 });

test("題目不夠打完怪物並容許答錯時不能開始", async ({ page }) => {
  // 3 隻怪物共 6 滴血，2 顆心再留 1 題，至少 7 題
  await seed(page, 6, "versus");
  await page.getByRole("button", { name: "下一步", exact: true }).click();
  await page.getByRole("button", { name: "下一步", exact: true }).click();
  await expect(page.getByText("3 隻怪物、2 顆心至少要 7 題")).toBeVisible();
  await expect(page.getByRole("button", { name: "開始比賽", exact: true })).toBeDisabled();
});

test("比賽：答對扣怪物血、答錯扣心，先打完全部怪物的隊伍獲勝", async ({ page }) => {
  test.slow();
  await seed(page, 12, "versus");
  await page.getByRole("button", { name: "下一步", exact: true }).click();
  await page.getByRole("button", { name: "下一步", exact: true }).click();
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();
  await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();
  await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();

  const redFoe = page.locator('[data-quest-foe="red"]');
  await expect(page.getByRole("button", { name: "紅隊選 正確", exact: true })).toBeEnabled({ timeout: 10_000 });
  await pick(page, "紅隊", "正確");
  await expect(redFoe).toContainText("第 2 / 3 關");

  await pick(page, "藍隊", "錯誤");
  await expect(page.getByRole("img", { name: "藍隊剩下的心 1 顆" })).toBeVisible();
  await expect(page.locator('[data-quest-lane="blue"]')).toContainText("怪物反擊！");

  // 紅隊再答對 5 題打完 2 滴與 3 滴的怪物
  for (let hit = 0; hit < 5; hit++) {
    const button = page.getByRole("button", { name: "紅隊選 正確", exact: true });
    await expect(button).toBeEnabled();
    await pick(page, "紅隊", "正確");
  }
  await expect(page.locator('[data-quest-result="red"]')).toHaveText("紅隊 獲勝！");
  await expect(page.getByRole("button", { name: "再玩一次", exact: true })).toBeVisible();
});

test("合作：兩隊共用心，扣光就闖關失敗", async ({ page }) => {
  test.slow();
  await seed(page, 12, "coop");
  await page.getByRole("button", { name: "下一步", exact: true }).click();
  await page.getByRole("button", { name: "下一步", exact: true }).click();
  await page.getByRole("button", { name: "開始闖關", exact: true }).click();
  await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();
  await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();

  await expect(page.getByRole("button", { name: "紅隊選 錯誤", exact: true })).toBeEnabled({ timeout: 10_000 });
  await pick(page, "紅隊", "錯誤");
  await expect(page.getByRole("img", { name: "兩隊剩下的心 1 顆" })).toBeVisible();
  await pick(page, "藍隊", "錯誤");
  await expect(page.locator('[data-quest-result="lose"]')).toHaveText("闖關失敗");
});
