import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { fillFirst } from "./new-bank";
import { interceptShare, receiveShare } from "./share-link";

const title = "QA分享勾選題目";
const assets = "docs/qa/reports/assets/2026-10-19-71adf62";

async function createBank(page: Page, baseURL: string, disableSecond: boolean) {
  await page.goto(`${baseURL}/quiz/territory`, { waitUntil: "domcontentloaded" });
  // 設定頁就是單元頁：一進來設定卡就開著
  await page.getByRole("dialog").waitFor();
  await page.getByRole("button", { name: "在瀏覽器出題", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "新增題庫" });
  await editor.getByRole("textbox", { name: /^題庫名稱/ }).fill(title);
  await fillFirst(editor);
  await editor.getByRole("button", { name: "新增題目" }).click();
  await editor.getByRole("textbox", { name: "第 2 題題目", exact: true }).fill("臺北是臺灣的首都");
  await editor.getByRole("combobox", { name: "第 2 題題型" }).selectOption("boolean");
  if (disableSecond) await editor.getByRole("checkbox", { name: "使用第 2 題", exact: true }).click();
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
}

async function receiveBank(page: Page, browser: Browser, baseURL: string, testInfo: TestInfo) {
  const shared = await interceptShare(page);
  await createBank(page, baseURL, false);
  await page.getByRole("button", { name: "分享課程", exact: true }).click();
  const shareLink = await shared("/quiz/territory");
  const context = await browser.newContext({
    viewport: testInfo.project.name === "mobile" ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  });
  try {
    const setup = await context.newPage();
    await createBank(setup, baseURL, true);
    await setup.close();
    const recipient = await context.newPage();
    await receiveShare(recipient, shareLink);
    await expect.poll(() => new URL(recipient.url()).hash).toBe("");
    await expect(recipient.getByRole("dialog", { name: "領地戰設定" })).toBeVisible();
    return { context, recipient };
  } catch (error) {
    await context.close();
    throw error;
  }
}

test("手機共用題庫清單的開始鈕完整留在視窗內", async ({ page, browser, baseURL }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "390px 手機版的版面合約");
  test.slow();
  const { context, recipient } = await receiveBank(page, browser, baseURL!, testInfo);
  try {
    // 設定卡從右邊滑進來，停下來才量
    await recipient.getByRole("dialog", { name: "領地戰設定" }).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const next = await recipient.getByRole("button", { name: "開始比賽", exact: true }).boundingBox();
    const viewport = recipient.viewportSize()!;
    await recipient.screenshot({ path: `${assets}/TERR-013-mobile.png`, scale: "css" });
    await writeFile(`${assets}/TERR-013-mobile.json`, JSON.stringify({ viewport, next }, null, 2));
    expect(next).not.toBeNull();
    expect(next!.x).toBeGreaterThanOrEqual(0);
    expect(next!.x + next!.width).toBeLessThanOrEqual(viewport.width);
  } finally {
    await context.close();
  }
});
