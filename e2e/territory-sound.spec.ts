import { openScene } from "./open-setup";
import { expect, test } from "@playwright/test";

// 音檔用 howler 播，一個檔一個 AudioBuffer，靠長度認得是哪一個
const NAMES = ["press", "countdown", "countdown-go", "territory-victory", "territory-tie"];

test("領地戰：準備好了、倒數、開始與勝負各響自己的聲音，關掉音效就不響", async ({ page }) => {
  test.slow(); // 倒數加上結算
  await page.addInitScript(() => {
    const heard: number[] = [];
    Object.assign(window, { qaHeard: heard });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer) heard.push(this.buffer.duration);
      return start.apply(this, args);
    };
    // 平面棋盤沒有 8 秒的決勝演出，結算快
    delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).transferControlToOffscreen;
    Object.defineProperty(window, "speechSynthesis", { value: undefined });
  });
  await openScene(page, "/quiz/territory");
  const lengths = await page.evaluate(async (names) => {
    const context = new AudioContext();
    return Promise.all(names.map(async (name) => {
      const file = await fetch(`/sounds/${name}.mp3`).then((response) => response.arrayBuffer());
      return [name, (await context.decodeAudioData(file)).duration] as const;
    }));
  }, NAMES);
  const heard = async () => {
    const list = await page.evaluate(() => (window as unknown as { qaHeard: number[] }).qaHeard);
    return list.flatMap((seconds) => lengths.find(([, length]) => Math.abs(length - seconds) < 0.005)?.[0] ?? []);
  };
  const board = page.locator("[data-territory-board]");
  const ready = async () => {
    await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();
    await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();
    await expect(board.getByRole("button", { name: /藍隊選/ }).first()).toBeVisible({ timeout: 15_000 });
  };
  const settle = async () => {
    await page.locator("#game-stage > header").getByRole("button", { name: "離開", exact: true }).click();
    await page.getByRole("button", { name: "直接結算", exact: true }).click();
  };

  await page.getByRole("button", { name: "遊戲設定", exact: true }).click();
  await page.locator('[id="每題倒數-3"]').click();
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();
  await ready();
  await expect.poll(heard).toEqual(["press", "press", "countdown", "countdown", "countdown", "countdown-go"]);

  // 一格都還沒占就結算是平手
  await settle();
  await expect(board.getByText("平手！", { exact: true })).toBeVisible();
  await expect.poll(async () => (await heard()).at(-1)).toBe("territory-tie");

  await page.getByRole("button", { name: "再來一局", exact: true }).click();
  await ready();
  await board.getByRole("button", { name: /藍隊選/ }).first().click();
  await settle();
  await expect(board.getByText(/隊 獲勝！/)).toBeVisible();
  await expect.poll(async () => (await heard()).at(-1)).toBe("territory-victory");

  await page.getByRole("button", { name: "聲音設定", exact: true }).click();
  await page.getByRole("button", { name: "關閉音效" }).click();
  await page.keyboard.press("Escape");
  const before = (await heard()).length;
  await page.getByRole("button", { name: "再來一局", exact: true }).click();
  await ready();
  expect((await heard()).length).toBe(before);
});
