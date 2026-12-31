import { expect, test, type Locator } from "@playwright/test";
import * as XLSX from "xlsx";
import { SETUP_PAGES, openSetup } from "./open-setup";


async function expectAlignedAnswers(shortButton: Locator, longButton: Locator) {
  await shortButton.evaluate(() => document.fonts.ready.then(() => undefined));
  const longElement = await longButton.elementHandle();
  expect(longElement).not.toBeNull();
  // Dialog 進場會縮放整組答案，兩次跨 frame 的 boundingBox 會量到不同縮放率。
  // 在同一次瀏覽器執行裡量兩顆，仍要求寬高差小於原本的 0.05px。
  await expect.poll(() => shortButton.evaluate((short, long) => {
    const a = short.getBoundingClientRect();
    const b = long!.getBoundingClientRect();
    return Math.max(Math.abs(a.width - b.width), Math.abs(a.height - b.height));
  }, longElement)).toBeLessThan(0.05);
  await longElement?.dispose();
  const shortFont = await shortButton.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const longFont = await longButton.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(longFont).toBeLessThanOrEqual(shortFont);
  expect(await longButton.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
}

const longAnswer = "植物利用陽光製造養分的過程";
const workbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(Array.from({ length: 6 }, (_, i) => ({
  題型: "選擇", 題目: `哪個選項描述光合作用？（第 ${i + 1} 題）`,
  選項A: "呼吸", 選項B: "吸收水分", 選項C: "製造養分", 選項D: longAnswer,
  正確答案: "D", 難度: "普通",
}))), "題庫");
const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

for (const [route, start] of [["/ultimate-password", "開始遊戲"], ["/quiz/morris", "開始比賽"], ["/monopoly", "開始遊戲"]]) {
  test(`${route} 超長答案匯入只提醒，仍能繼續設定`, async ({ page }) => {
    test.slow(); // 開發站首次編譯與兩隊倒數也算在這段操作內
    await page.route(/\/(?:ingest|monitoring)(?:\/|$|\?)/, (route) => route.fulfill({ status: 204 }));
    await openSetup(page, route, start);
    await page.locator('input[type="file"]').setInputFiles({ name: "長答案.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer });
    const warning = page.getByRole("status").filter({ hasText: "超過 10 個字" });
    await expect(warning).toContainText(longAnswer);
    await expect(warning).toContainText("仍可使用");
    await expect(page.getByRole("radio", { name: "長答案" })).toBeChecked();
    await expect(page.getByRole("button", { name: SETUP_PAGES.includes(route) ? start : "下一步", exact: true })).toBeEnabled();
    if (route === "/quiz/morris") {
      await page.getByRole("button", { name: "開始比賽", exact: true }).click();
      await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();
      await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();
      const longButton = page.getByRole("button", { name: `紅隊選 ${longAnswer}`, exact: true });
      const shortButton = page.getByRole("button", { name: "紅隊選 呼吸", exact: true });
      await expect(longButton).toBeVisible({ timeout: 15_000 });
      await expectAlignedAnswers(shortButton, longButton);
      expect(await longButton.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
      const lane = page.locator('[data-morris-lane="red"]');
      const header = await lane.locator("header").boundingBox();
      const question = await lane.getByText(/^哪個選項描述光合作用/).boundingBox();
      expect(question!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
      await longButton.click();
      await expect(page.getByText("紅隊，選一個空格放棋", { exact: true })).toBeVisible();
      return;
    }
    if (route === "/monopoly") {
      await page.getByRole("dialog").getByRole("button", { name: "開始遊戲", exact: true }).click();
      // 固定骰點落在第 2 格買地，讓題目視窗的檢查可重現。
      await page.evaluate(() => { Math.random = () => 0.1; });
      await page.getByRole("button", { name: "擲骰子", exact: true }).click();
      const longButton = page.getByRole("button", { name: `玩家1選 ${longAnswer}`, exact: true });
      await expect(longButton).toBeVisible({ timeout: 15_000 });
      const shortButton = page.getByRole("button", { name: "玩家1選 呼吸", exact: true });
      await expectAlignedAnswers(shortButton, longButton);
      expect(await longButton.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
      // 題目框在畫面中下；頭像浮在框上方，不會被推出畫面
      const card = (await page.getByRole("dialog").boundingBox())!;
      const { width, height } = page.viewportSize()!;
      expect(Math.abs(card.x + card.width / 2 - width / 2)).toBeLessThan(2);
      expect(card.y + card.height / 2).toBeGreaterThan(height / 2);
      const avatar = page.getByRole("dialog").locator("xpath=preceding-sibling::*").locator("img").first();
      await expect.poll(async () => (await avatar.boundingBox())?.y ?? -1).toBeGreaterThanOrEqual(16);

      // 答完按暫停再回來，還是答完的樣子，不能重答
      await longButton.click();
      await expect(page.getByText("答對了！", { exact: true })).toBeVisible();
      const bar = page.locator("#game-stage > header");
      await bar.getByRole("button", { name: "暫停" }).click();
      await expect(longButton).toBeHidden();
      await page.getByRole("button", { name: "繼續遊戲" }).click();
      await expect(longButton).toBeDisabled();
      await page.getByRole("button", { name: "確定", exact: true }).click();
      await expect(page.getByText(/^購買.+？$/)).toBeVisible();
      return;
    }
    await page.getByRole("button", { name: "開始遊戲", exact: true }).click();
    const shortButton = page.getByRole("button", { name: "呼吸", exact: true });
    const longButton = page.getByRole("button", { name: longAnswer, exact: true });
    await expect(longButton).toBeVisible();
    const shortBox = await shortButton.boundingBox();
    const longBox = await longButton.boundingBox();
    expect(shortBox).not.toBeNull();
    expect(longBox).not.toBeNull();
    expect(longBox!.height).toBeGreaterThanOrEqual(44);
    expect(shortBox!.height).toBeCloseTo(longBox!.height, 1);
    for (const answer of ["吸收水分", "製造養分"]) {
      const box = await page.getByRole("button", { name: answer, exact: true }).boundingBox();
      expect(box!.width).toBeCloseTo(longBox!.width, 1);
      expect(box!.height).toBeCloseTo(longBox!.height, 1);
    }
    const shortFontSize = await shortButton.getByText("呼吸", { exact: true }).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    const mediumFontSize = await page.getByRole("button", { name: "吸收水分", exact: true }).getByText("吸收水分", { exact: true }).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    const longFontSize = await longButton.getByText(longAnswer, { exact: true }).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(shortFontSize).toBe(mediumFontSize);
    expect(mediumFontSize).toBeGreaterThanOrEqual(longFontSize);
    expect(longFontSize).toBeGreaterThanOrEqual(16);
    for (const button of [shortButton, longButton]) {
      expect(await button.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    }
    await longButton.click();
    await expect(page.getByText("答對了", { exact: false }).first()).toBeVisible();
  });
}
