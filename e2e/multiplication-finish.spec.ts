import { expect, test, type Page } from "@playwright/test";
import { openSetup } from "./open-setup";

/** 設定卡改成 10 題後開始 */
async function start(page: Page) {
  await openSetup(page, "/multiplication");
  await page.getByRole("button", { name: "題數", exact: true }).click();
  await page.getByRole("group", { name: "出幾題" }).getByRole("button", { name: "10 題" }).click();
  await page.getByRole("button", { name: "開始練習", exact: true }).click();
}

test("九九乘法完成後保留作答紀錄，窄螢幕不遮住分數", async ({ page }, testInfo) => {
  test.slow();
  await page.addInitScript(() => { Math.random = () => 0.11; });
  await start(page);

  const seen = new Set<string>();
  for (let index = 0; index < 10; index++) {
    const equation = page.locator(".quiz-enter > p");
    const text = await equation.textContent();
    const match = text?.match(/(\d+)\s*×\s*(\d+)\s*=/);
    expect(match).not.toBeNull();
    seen.add(`${match![1]}x${match![2]}`);
    const answer = Number(match![1]) * Number(match![2]);
    // 排列圖只說每排幾隻、有幾排，不說總數
    const array = page.getByRole("img", { name: `排列圖：每排 ${match![1]} 隻羊，有 ${match![2]} 排`, exact: true });
    await expect(array).toBeVisible();
    // 手機的圓點曾經縮成 0，只剩上面那行字
    expect((await array.locator("span").first().boundingBox())!.height).toBeGreaterThan(8);
    // 選項前面有 A–D，數字讀可及名稱
    const options = page.locator(".quiz-enter").getByRole("button", { name: /^\d+$/ });
    const values = await options.evaluateAll((list) => list.map((option) => Number(option.getAttribute("aria-label"))));
    const choice = index === 0 ? values.find((value) => value !== answer)! : answer;
    await page.locator(".quiz-enter").getByRole("button", { name: `${choice}`, exact: true }).click();
    if (index < 9) {
      await expect(page.getByText(new RegExp(`第 ${index + 2} / 10 題`))).toBeVisible({ timeout: 3_000 });
    }
  }

  expect(seen.size).toBe(10);
  await expect(page.getByRole("button", { name: "再練一輪", exact: true })).toBeVisible();
  await expect(page.locator(".cheer-pop")).toContainText("9/10");
  await expect(page.getByText("好厲害！", { exact: true })).toBeVisible();
  const log = page.getByRole("complementary", { name: "作答紀錄" });
  await expect(log.locator("li")).toHaveCount(10);
  await expect(log.locator("li").first()).toContainText("答錯");

  const logBox = await log.boundingBox();
  const scoreBox = await page.locator(".cheer-pop").boundingBox();
  expect(logBox).not.toBeNull();
  expect(scoreBox).not.toBeNull();
  // 分數不能被浮在上面的圓鈕蓋住
  for (const button of await page.locator("#game-stage > header").getByRole("button").all()) {
    const box = (await button.boundingBox())!;
    expect(box.x < scoreBox!.x + scoreBox!.width && scoreBox!.x < box.x + box.width && box.y < scoreBox!.y + scoreBox!.height && scoreBox!.y < box.y + box.height).toBe(false);
  }
  await expect(page.locator(".cheer-pop")).toBeInViewport();
  const horizontalOverlap = logBox!.x < scoreBox!.x + scoreBox!.width && scoreBox!.x < logBox!.x + logBox!.width;
  const verticalOverlap = logBox!.y < scoreBox!.y + scoreBox!.height && scoreBox!.y < logBox!.y + logBox!.height;
  expect(horizontalOverlap && verticalOverlap).toBe(false);

  if (process.env.QA_CAPTURE_DIR) {
    await page.screenshot({ path: `${process.env.QA_CAPTURE_DIR}/MULT-004-${testInfo.project.name}-light.png`, fullPage: true });
    await page.locator("html").evaluate((element) => element.classList.add("dark"));
    await page.screenshot({ path: `${process.env.QA_CAPTURE_DIR}/MULT-004-${testInfo.project.name}-dark.png`, fullPage: true });
  }
});

test("九九乘法全對時顯示滿分貼紙與紙屑畫布", async ({ page }, testInfo) => {
  test.slow();
  await start(page);

  for (let index = 0; index < 10; index += 1) {
    const question = await page.locator(".quiz-enter > p").textContent();
    const match = question?.match(/(\d+)\s*×\s*(\d+)\s*=/);
    expect(match).not.toBeNull();
    const answer = Number(match![1]) * Number(match![2]);
    await page.locator(".quiz-enter").getByRole("button", { name: `${answer}`, exact: true }).click();
    if (index < 9) await expect(page.getByText(new RegExp(`第 ${index + 2} / 10 題`))).toBeVisible();
  }

  await expect(page.locator(".cheer-pop")).toContainText("10/10");
  await expect(page.locator(".victory-tape")).toBeVisible();
  await expect(page.locator("#game-stage canvas")).toBeVisible();
  if (process.env.QA_CAPTURE_DIR) {
    await page.screenshot({ path: `${process.env.QA_CAPTURE_DIR}/MULT-002-${testInfo.project.name}-all-correct.png`, fullPage: true });
  }
});
