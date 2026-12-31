import { expect, test } from "@playwright/test";

test("翻牌配對完成後顯示結算，能再玩一次", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "memory-game",
      JSON.stringify({
        state: {
          deck: [
            { id: "a", faces: ["甲一", "甲二"], sameFace: false },
            { id: "b", faces: ["乙一", "乙二"], sameFace: false },
          ],
          preview: false,
          sound: false,
        },
        version: 0,
      }),
    );
  });

  await page.goto("/memory");
  await page.getByRole("button", { name: "開始遊戲", exact: true }).click();
  for (const face of ["甲一", "甲二", "乙一", "乙二"]) {
    await page.locator("button.memory-card").filter({ hasText: face }).click();
  }

  await expect(page.getByText("全部配對完成！", { exact: true })).toBeVisible();
  await expect(page.getByText(/翻了 \d+ 次/)).toHaveCount(0);
  await page.getByRole("button", { name: "再玩一次", exact: true }).last().click();
  await expect(page.getByText(/全部配對完成/)).toBeHidden();
  await expect(page.getByRole("button", { name: "蓋著的牌" })).toHaveCount(4);
});

test("遊玩頁的圓鈕：八張牌整盤放得進畫面；重新與離開都先確認；暫停與開設定時偷看不倒數", async ({ page }) => {
  await page.addInitScript(() => {
    const deck = ["甲", "乙", "丙", "丁"].map((face, i) => ({ id: `${i}`, faces: [`${face}一`, `${face}二`], sameFace: false }));
    localStorage.setItem("memory-game", JSON.stringify({ state: { deck, preview: true, sound: false }, version: 0 }));
  });
  await page.goto("/memory");
  await page.getByRole("button", { name: "開始遊戲", exact: true }).click();

  const bar = page.locator("#game-stage > header");
  await bar.getByRole("button", { name: "暫停" }).click();
  expect(await bar.getByRole("button").evaluateAll((all) => all.map((b) => b.getAttribute("aria-label")))).toEqual(
    expect.arrayContaining(["離開", "說明", "繼續", "設定", "聲音設定", "重新開始"]),
  );
  // 偷看只有兩秒：暫停、開設定都要停住
  const hidden = page.locator('.memory-card[data-face-up="false"]');
  await page.waitForTimeout(2300);
  await expect(hidden).toHaveCount(0);
  await page.getByRole("button", { name: "繼續遊戲" }).click();
  await bar.getByRole("button", { name: "設定", exact: true }).click();
  await page.waitForTimeout(2300);
  await expect(hidden).toHaveCount(0);
  await page.getByRole("dialog").getByRole("button", { name: "繼續遊戲" }).click();
  await expect(hidden).toHaveCount(8);

  const fits = await page.locator(".memory-card").evaluateAll((cards) => {
    const boxes = cards.map((card) => card.getBoundingClientRect());
    return {
      sizes: new Set(boxes.map((b) => Math.round(b.width))).size,
      inside: boxes.every((b) => b.top >= 0 && b.left >= 64 && b.right <= innerWidth - 64 && b.bottom <= innerHeight),
    };
  });
  expect(fits).toEqual({ sizes: 1, inside: true });

  await page.locator(".memory-card").first().click();
  await expect(hidden).toHaveCount(7);
  await bar.getByRole("button", { name: "重新開始" }).click();
  await page.getByRole("button", { name: "繼續玩" }).click();
  await expect(hidden).toHaveCount(7);
  await bar.getByRole("button", { name: "重新開始" }).click();
  await page.getByRole("dialog", { name: "要重新開始嗎？" }).getByRole("button", { name: "重新開始" }).click();
  await expect(hidden).toHaveCount(8);

  await bar.getByRole("button", { name: "離開" }).click();
  await page.getByRole("dialog", { name: "要離開這一局嗎？" }).getByRole("button", { name: "離開" }).click();
  await expect(page.getByRole("navigation", { name: "麵包屑" })).toBeVisible();
  await expect(page.getByRole("button", { name: "開始遊戲", exact: true })).toBeVisible();
});
