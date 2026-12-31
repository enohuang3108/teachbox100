import { expect, test } from "@playwright/test";

const MONOPOLY_PATH = "/monopoly";

// 其他大富翁測試都關掉 3D（open-setup.ts），這裡專門顧 3D 島上的棋盤；本機用真的 GPU
if (process.platform === "darwin") test.use({ launchOptions: { args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] } });

test("大富翁在 3D 島上開局、擲骰、棋子走到新的格子，顯示卡收走就換平面棋盤接著玩", async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(MONOPOLY_PATH, { waitUntil: "domcontentloaded" });
  const card = page.getByRole("dialog");
  await card.waitFor();
  await card.getByRole("button", { name: "開始遊戲", exact: true }).click();

  // 棋盤是畫布，棋子在哪另外寫成文字；平面棋盤沒有這份清單
  const first = page.getByRole("list", { name: "玩家位置" }).getByRole("listitem").first();
  // 3D 的程式是另外載的，冷啟動時不只 5 秒
  await expect(first).toHaveText("玩家1在起點", { timeout: 20_000 });
  const dice = page.getByRole("button", { name: "擲骰子", exact: true });
  // 鏡頭到位之前點不到
  await dice.click();
  await expect(first).not.toHaveText("玩家1在起點", { timeout: 15_000 });
  const position = await page.evaluate(() => JSON.parse(localStorage.getItem("monopoly-game")!).state.game.players[0].position);
  expect(position).toBeGreaterThan(0);

  expect(await page.evaluate(() => (window as { __engines?: Record<string, { drawn: boolean }> }).__engines?.monopoly?.drawn)).toBe(true);
  // 畫布交給 worker 了，頁面拿不到它的 WebGL：請 worker 自己收走
  await page.evaluate(() => (window as { __engines?: Record<string, { worker: Worker }> }).__engines!.monopoly.worker.postMessage({ type: "lose" }));
  await expect(page.getByRole("img", { name: "馬祖藍眼淚" })).toBeVisible();
  await expect(page.getByRole("list", { name: "玩家位置" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("拿不到 OffscreenCanvas（舊瀏覽器）：改用平面棋盤與骰子字，照樣擲骰走棋", async ({ page }) => {
  await page.addInitScript(() => { delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).transferControlToOffscreen; });
  await page.goto(MONOPOLY_PATH, { waitUntil: "domcontentloaded" });
  const card = page.getByRole("dialog");
  await card.getByRole("button", { name: "開始遊戲", exact: true }).click();
  await expect(page.getByRole("img", { name: "馬祖藍眼淚" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("list", { name: "玩家位置" })).toHaveCount(0);
  await page.getByRole("button", { name: "擲骰子", exact: true }).click();
  await expect(page.getByRole("img", { name: /^擲出 .+ 點$/ }).getByText(/[⚀-⚅]/).first()).toBeVisible();
  // 骰子字出來後遊戲要走下去：走到新的格子，跳出題目、卡片或輪到下一位
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("monopoly-game")!).state.game.players[0].position)).toBeGreaterThan(0);
  const next = page.getByRole("dialog").or(page.getByRole("button", { name: "確定", exact: true })).or(page.getByText("換你了")); // 題目、機會命運卡、下一位
  await expect(next).not.toHaveCount(0, { timeout: 15_000 });
});

test("自己引擎的版本連擲很多次：骰子的畫布重複用，島不會因為 WebGL 太多被收走", async ({ page }) => {
  test.slow();
  await page.addInitScript(() => {
    const make = HTMLCanvasElement.prototype.transferControlToOffscreen, w = window as { handed?: number };
    HTMLCanvasElement.prototype.transferControlToOffscreen = function () { w.handed = (w.handed ?? 0) + 1; return make.call(this); };
  });
  await page.goto(MONOPOLY_PATH, { waitUntil: "domcontentloaded" });
  await page.getByRole("dialog").getByRole("button", { name: "開始遊戲", exact: true }).click();
  const position = page.getByRole("list", { name: "玩家位置" }).getByRole("listitem").first();
  // 重新開始每次都把整個遊戲元件換掉，島與骰子都要接回同一張畫布
  for (let i = 0; i < 4; i++) {
    await expect(position).toHaveText("玩家1在起點", { timeout: 20_000 });
    await page.getByRole("button", { name: "擲骰子", exact: true }).click();
    await expect(position).not.toHaveText("玩家1在起點", { timeout: 15_000 });
    const bar = page.locator("#game-stage > header");
    await bar.getByRole("button", { name: "重新開始", exact: true }).click();
    await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "重新開始", exact: true }).click();
  }
  expect(await page.evaluate(() => (window as { handed?: number }).handed)).toBeLessThanOrEqual(3); // 島一張、骰子最多兩張
  expect(await page.evaluate(() => (window as { __engines?: Record<string, { failed: boolean }> }).__engines?.monopoly?.failed)).toBe(false);
});

test("自己引擎的版本在結算畫面重新整理：島不會留在結果後面，離開回設定頁又看得到", async ({ page }) => {
  await page.goto(MONOPOLY_PATH, { waitUntil: "domcontentloaded" });
  await page.getByRole("dialog").getByRole("button", { name: "開始遊戲", exact: true }).click();
  const bar = page.locator("#game-stage > header");
  await bar.getByRole("button", { name: "離開", exact: true }).click();
  await page.getByRole("button", { name: "直接結算", exact: true }).click();
  const result = page.getByText("先看手上的錢"), stage = page.locator("#monopoly-lite-canvas");
  await expect(result).toBeVisible();
  await expect(stage).toBeHidden();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(result).toBeVisible();
  await expect(stage).toBeHidden();
  await bar.getByRole("button", { name: "離開", exact: true }).click();
  await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "離開", exact: true }).click();
  await expect(page.getByRole("button", { name: "開始遊戲", exact: true })).toBeVisible();
  await expect(stage).toBeVisible();
});

test("設定頁運鏡時，熱氣球的影子只補它那一塊，不會每幾格就重畫整張陰影圖", async ({ page }) => {
  await page.goto(MONOPOLY_PATH, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => (window as { __engines?: Record<string, { complete: unknown }> }).__engines?.monopoly?.complete);
  // 格子的字與圖都畫完，剩下的只有鏡頭與熱氣球在動
  await expect(page.locator("#monopoly-lite-canvas")).toHaveAttribute("data-tiles", "", { timeout: 20_000 });
  const shadow = await page.evaluate(() => new Promise<number[]>((done) => {
    const seen: number[] = [], { worker } = (window as unknown as { __engines: Record<string, { worker: Worker }> }).__engines.monopoly;
    worker.addEventListener("message", ({ data }) => { if (data.type === "stats" && seen.push(data.shadowAvg) === 3) done(seen); });
  }));
  // 重畫整張一次約 73 次繪製，平均下來是 24；第一秒可能還包含到齊那次
  expect(shadow.at(-1)).toBeGreaterThan(0);
  expect(shadow.at(-1)).toBeLessThan(8);
});
