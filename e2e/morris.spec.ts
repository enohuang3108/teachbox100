import { expect, test, type Page } from "@playwright/test";
import { openScene } from "./open-setup";

const MORRIS_PATH = "/quiz/morris";

/** 棋盤在畫面上的框：九格按鈕的外接框（平面棋盤是格子本身，3D 是 worker 投影過來的位置）；3D 開局時鏡頭還在轉，等兩次量到一樣 */
async function boardBox(page: Page) {
  const measure = () => page.locator("[data-morris-cell]").evaluateAll((cells) => {
    const r = cells.map((c) => c.getBoundingClientRect());
    const x = Math.min(...r.map((b) => b.left)), y = Math.min(...r.map((b) => b.top));
    return { x, y, width: Math.max(...r.map((b) => b.right)) - x, height: Math.max(...r.map((b) => b.bottom)) - y };
  });
  // 第一次檢查是立刻跑的，還沒有上一次可以比，一定要等到隔一秒的下一次
  let last = { x: Infinity, y: 0, width: 0, height: 0 };
  await expect.poll(async () => { const now = await measure(); const moved = now.width > 0 ? Math.abs(now.x - last.x) + Math.abs(now.width - last.width) : Infinity; last = now; return moved; }, { intervals: [1000], timeout: 15_000 }).toBeLessThan(0.5);
  return last;
}

const bank = Array.from({ length: 6 }, (_, index) => ({
  id: `e2e-${index}`,
  type: "choice",
  text: `測試題目 ${index + 1}`,
  options: ["正確", "錯誤"],
  answer: "正確",
  explanation: `解析 ${index + 1}`,
  difficulty: "easy",
}));

test("圈叉搶答會鎖場下棋、暫停答錯冷卻並可手動和局", async ({ page }) => {
  await page.addInitScript((questions) => {
    localStorage.setItem(
      "morris-game",
      JSON.stringify({
        state: {
          bank: questions,
          useDefault: false,
          cap: "hard",
          names: ["紅隊", "藍隊"],
          sound: false,
        },
        version: 0,
      }),
    );
  }, bank);

  await openScene(page, MORRIS_PATH);
  // 確定畫的是 3D（不是退成平面棋盤），點格子才是在測 worker 傳回來的格子位置
  await expect.poll(() => page.evaluate(() => (window as { __engines?: Record<string, { drawn: boolean }> }).__engines?.morris?.drawn ?? false)).toBe(true);
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();

  await expect(page.getByText("站到自己的題目旁，準備好再按。", { exact: true })).toHaveCount(0);
  const progress = page.locator("[data-morris-lane]").getByText("1 / 6", { exact: true });
  await expect(progress).toHaveCount(0);
  const readyLabel = page.locator("[data-morris-ready-label]");
  await expect(readyLabel).toHaveText("READY?");
  const readyLabelBox = await readyLabel.boundingBox();
  const readyGridBox = await boardBox(page);
  expect(readyLabelBox).not.toBeNull();
  expect(readyGridBox).not.toBeNull();
  expect(readyLabelBox!.x + readyLabelBox!.width / 2).toBeCloseTo(
    readyGridBox!.x + readyGridBox!.width / 2,
    0,
  );
  expect(readyLabelBox!.y + readyLabelBox!.height / 2).toBeCloseTo(
    readyGridBox!.y + readyGridBox!.height / 2,
    0,
  );
  const redReadyBox = await page
    .getByRole("button", { name: "紅隊準備好了", exact: true })
    .boundingBox();
  expect(redReadyBox).not.toBeNull();
  expect(redReadyBox!.width).toBeGreaterThanOrEqual(160);
  expect(redReadyBox!.height).toBeGreaterThanOrEqual(56);

  await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();
  await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();
  await expect(page.getByText(/^測試題目 /)).toHaveCount(0);
  // 倒數時框裡維持「準備好了 ✓」，數字在棋盤中間
  await expect(page.getByRole("button", { name: "紅隊準備好了 ✓", exact: true })).toBeDisabled();
  await expect(page.getByText("1", { exact: true })).toBeVisible({ timeout: 4_000 });
  await expect(page.getByText(/^測試題目 /).first()).toBeVisible({ timeout: 2_000 });
  await expect(progress).toHaveCount(0);
  const initialGrid = await boardBox(page);
  expect(initialGrid).not.toBeNull();
  expect(Math.abs(initialGrid.width - initialGrid.height)).toBeLessThan(initialGrid.width * 0.03);
  await expect(page.getByText("先連成三枚的一隊獲勝", { exact: true })).toHaveCount(0);
  await expect(page.getByText("紅隊 ○　藍隊 ×", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "紅隊選 錯誤", exact: true }).click();
  await expect(page.getByText("答錯了，3 秒後換題", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "藍隊選 正確", exact: true }).click();
  await expect(page.getByText("答對了，取得一個棋步", { exact: true })).toBeVisible();
  await expect(page.getByText("藍隊，選一個空格放棋", { exact: true })).toBeVisible();
  const blueLane = page.locator('[data-morris-lane="blue"]');
  await expect(blueLane).toHaveClass(/morris-action-lane/);
  await expect(page.locator('[data-morris-lane="red"]')).not.toHaveClass(/morris-action-lane/);
  await expect(page.getByRole("button", { name: "紅隊選 正確", exact: true })).toBeDisabled();
  await expect(page.locator('[data-morris-cell][data-action-hint="true"]')).toHaveCount(9);
  await page.getByRole("button", { name: "空格 1", exact: true }).click();
  const gridAfterPiece = await boardBox(page);
  expect(gridAfterPiece).not.toBeNull();
  expect(gridAfterPiece!.width).toBeCloseTo(initialGrid!.width, 1);
  expect(gridAfterPiece!.height).toBeCloseTo(initialGrid!.height, 1);

  await expect(page.getByText("答錯了，2 秒後換題", { exact: true })).toBeVisible({
    timeout: 1_500,
  });

  await page.getByRole("button", { name: "藍隊選 正確", exact: true }).click();
  await page.getByRole("button", { name: "空格 2", exact: true }).click();
  await page.getByRole("button", { name: "藍隊選 正確", exact: true }).click();
  await page.getByRole("button", { name: "空格 4", exact: true }).click();
  await page.getByRole("button", { name: "藍隊選 正確", exact: true }).click();
  await expect(page.locator('[data-morris-cell][data-action-hint="true"]')).toHaveCount(3);
  await page.locator('[data-morris-cell="0"]').click();
  await expect(page.locator('[data-morris-cell][data-action-hint="true"]')).toHaveCount(6);
  await page.locator('[data-morris-cell="2"]').click();

  await page.getByRole("button", { name: "離開", exact: true }).click();
  await page.getByRole("dialog", { name: "要離開這一局嗎？" }).getByRole("button", { name: "直接結算", exact: true }).click();
  await expect(page.getByText("和局", { exact: true })).toBeVisible();
  const resultDialog = page.getByRole("dialog", { name: "和局", exact: true });
  // 紅隊答錯過的那題排第一，點開是大畫面
  await resultDialog.getByRole("button", { name: "檢討題目", exact: true }).click();
  const review = page.getByRole("dialog", { name: "檢討題目", exact: true });
  await expect(review.getByRole("listitem").first()).toContainText("紅隊選「錯誤」");
  await review.getByRole("listitem").first().getByRole("button").click();
  const big = page.getByRole("dialog", { name: /^第 1 \/ \d+ 題$/ });
  await expect(big.getByText(/^解析 /)).toBeVisible();
  await expect(big.getByText("紅隊", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  const resultTitle = resultDialog.locator("[data-morris-result-title]");
  const stageBox = await page.locator("[data-morris-board]").boundingBox();
  const dialogBox = await resultDialog.boundingBox();
  expect(stageBox).not.toBeNull();
  expect(dialogBox).not.toBeNull();
  expect(dialogBox!.x + dialogBox!.width / 2).toBeCloseTo(
    stageBox!.x + stageBox!.width / 2,
    0,
  );
  expect(dialogBox!.y + dialogBox!.height / 2).toBeCloseTo(
    stageBox!.y + stageBox!.height / 2,
    0,
  );
  await expect(resultTitle).toHaveCSS("font-size", /(?:4[0-9]|[5-9][0-9]|[1-9][0-9]{2,})px/);
  await expect(page.getByRole("button", { name: "再玩一次", exact: true })).toBeVisible();
  await expect(resultDialog.getByRole("button", { name: "設定", exact: true })).toBeVisible();
});

test("圈叉搶答連線獲勝時畫出大圈叉並貼上獲勝紙膠帶", async ({ page }) => {
  await page.addInitScript((questions) => {
    localStorage.setItem(
      "morris-game",
      JSON.stringify({
        state: { bank: questions, useDefault: false, cap: "hard", names: ["紅隊", "藍隊"], sound: false },
        version: 0,
      }),
    );
  }, bank);

  await openScene(page, MORRIS_PATH);
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();
  await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();
  await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();

  // 紅隊按著還沒放，藍隊先答對：紅隊這次按壓作廢，輪回來後同一顆還按得動
  const red = page.getByRole("button", { name: "紅隊選 正確", exact: true });
  await red.hover({ timeout: 6_000 });
  await page.mouse.down();
  await expect(red).toHaveAttribute("data-pressed");
  await page.getByRole("button", { name: "藍隊選 正確", exact: true }).press("Enter");
  await expect(red).toBeDisabled();
  await page.mouse.up();
  await page.getByRole("button", { name: "空格 1", exact: true }).click();
  await expect(red).toBeEnabled();
  await red.hover();
  await page.mouse.down();
  await expect(red).toHaveAttribute("data-pressed");
  await page.mouse.move(2, 2);
  await page.mouse.up();
  await expect(red).toBeEnabled();

  for (const cell of [5, 9]) {
    await page.getByRole("button", { name: "藍隊選 正確", exact: true }).click({ timeout: 6_000 });
    await page.getByRole("button", { name: `空格 ${cell}`, exact: true }).click();
  }

  await expect(page.getByText("藍隊 獲勝！", { exact: true })).toBeVisible();
  await expect(page.locator(".morris-win-mark line")).toHaveCount(2);
  await page.getByRole("button", { name: "再玩一次", exact: true }).click();
  await expect(page.getByText("藍隊 獲勝！", { exact: true })).toHaveCount(0);
});

test("拿不到 OffscreenCanvas（舊瀏覽器）：改用平面棋盤，照樣能下", async ({ page }) => {
  await page.addInitScript((questions) => {
    delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).transferControlToOffscreen;
    localStorage.setItem("morris-game", JSON.stringify({ state: { bank: questions, useDefault: false, cap: "hard", names: ["紅隊", "藍隊"], sound: false }, version: 0 }));
  }, bank);
  await openScene(page, MORRIS_PATH);
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();
  await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();
  await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();
  await expect(page.locator("[data-morris-flat]")).toBeVisible();
  await page.getByRole("button", { name: "藍隊選 正確", exact: true }).click();
  await page.getByRole("button", { name: "空格 1", exact: true }).click();
  await expect(page.locator('[data-morris-cell="0"]')).toHaveAccessibleName("藍隊的棋");
});

test("手機按開始：棋盤直接就位，鏡頭不從藏著的設定頁那個角度飛過來", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openScene(page, MORRIS_PATH);
  await page.waitForTimeout(1500); // 讓 worker 在藏著的設定頁先轉一段
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();
  // 就位的寬限是 0.4 秒；飛過來的話 1 秒後還差很多
  await page.waitForTimeout(1000);
  const early = await page.locator('[data-morris-cell]').first().boundingBox();
  const settled = await boardBox(page);
  expect(early!.width).toBeGreaterThan(20);
  expect(Math.abs(early!.x - settled.x)).toBeLessThan(2);
  expect(Math.abs(early!.y - settled.y)).toBeLessThan(2);
});

/** 四選一，其中一題答錯會多一行解析：框裡最擠的樣子 */
const fourChoices = Array.from({ length: 6 }, (_, index) => ({
  id: `four-${index}`,
  type: "choice",
  text: `下列哪一個習慣最能省水？（第 ${index + 1} 題）`,
  options: ["洗米水拿來澆花", "水龍頭開著刷牙", "用流動的水解凍", "每天泡澡一小時"],
  answer: "洗米水拿來澆花",
  explanation: "洗米水、洗菜水都可以再拿來澆花或沖馬桶。",
  difficulty: "easy",
}));

for (const viewport of [{ width: 1920, height: 1080 }, { width: 1366, height: 768 }, { width: 1280, height: 720 }]) {
  test(`${viewport.width}×${viewport.height} 四個選項完整露在題目框裡`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript((bank) => {
      localStorage.setItem("morris-game", JSON.stringify({ state: { bank, useDefault: false, cap: "hard", names: ["紅隊", "藍隊"], sound: false }, version: 0 }));
    }, fourChoices);
    await openScene(page, MORRIS_PATH);
    await page.getByRole("button", { name: "開始比賽", exact: true }).click();
    for (const team of ["紅隊", "藍隊"]) await page.getByRole("button", { name: `${team}準備好了`, exact: true }).click();
    const lane = page.locator('[data-morris-lane="red"]');
    const options = lane.getByRole("button", { name: /^紅隊選 / });
    await expect(options).toHaveCount(4, { timeout: 15_000 });
    // 被捲動容器裁掉的不算露出來：量按鈕跟每一層會裁切的外框
    const hidden = () => options.evaluateAll((buttons) => Math.max(...buttons.map((button) => {
      const bottom = button.getBoundingClientRect().bottom;
      let over = bottom - innerHeight;
      for (let box = button.parentElement; box; box = box.parentElement) {
        const edge = box.getBoundingClientRect().bottom;
        if (getComputedStyle(box).overflowY !== "visible" || box.matches("[data-morris-lane]")) over = Math.max(over, bottom - edge);
      }
      return Math.round(over);
    })));
    expect(await hidden()).toBeLessThanOrEqual(0);
    await lane.getByRole("button", { name: "紅隊選 每天泡澡一小時", exact: true }).click();
    await expect(lane.getByText(/秒後換題/)).toBeVisible();
    expect(await hidden()).toBeLessThanOrEqual(0);
  });
}
