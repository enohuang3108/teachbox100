import { expect, test } from "@playwright/test";

// 其他大富翁測試都關掉 3D（open-setup.ts），這裡專門顧 3D 島上的棋盤；本機用真的 GPU
if (process.platform === "darwin") test.use({ launchOptions: { args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] } });

test("大富翁在 3D 島上開局、擲骰、棋子走到新的格子，顯示卡收走就換平面棋盤接著玩", async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/monopoly", { waitUntil: "domcontentloaded" });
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

  await page.evaluate(() => {
    // 第一張是島，骰子自己還有一張
    const canvas = document.querySelector("#game-stage canvas") as HTMLCanvasElement;
    (canvas.getContext("webgl2") as WebGL2RenderingContext).getExtension("WEBGL_lose_context")!.loseContext();
  });
  await expect(page.getByRole("img", { name: "馬祖藍眼淚" })).toBeVisible();
  await expect(page.getByRole("list", { name: "玩家位置" })).toHaveCount(0);
  expect(errors).toEqual([]);
});
