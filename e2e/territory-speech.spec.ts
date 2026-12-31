import { openSetup } from "./open-setup";
import { expect, test, type Page } from "@playwright/test";
import { territoryShare } from "../lib/territory/share";

type SpeechWindow = Window & {
  testUtterance?: SpeechSynthesisUtterance;
  speechCancels?: number;
};

test.setTimeout(90_000);

async function begin(page: Page, configure?: (page: Page) => Promise<void>) {
  await page.addInitScript(() => {
    if (!localStorage.getItem("territory-game")) localStorage.setItem("territory-game", JSON.stringify({ state: {
      useDefault: false, bank: [
        { id: "speech-1", type: "boolean", text: "太陽從東邊升起", answer: "是", difficulty: "easy" },
        { id: "speech-2", type: "boolean", text: "地球是圓的", answer: "是", difficulty: "easy" },
      ], cap: "hard", names: ["藍隊", "紅隊"], countdown: 3, size: "large", sound: true, reading: true,
    }, version: 0 }));
    // 朗讀預設是關的：這裡先當成老師在設定頁打開過
    localStorage.getItem("question-speech") ?? localStorage.setItem("question-speech", JSON.stringify({ state: { reading: true, speechRate: 0.9, voiceURI: "", units: {}, chosen: true }, version: 1 }));
    const w = window as SpeechWindow;
    w.speechCancels = 0;
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: class {
      text: string;
      constructor(text: string) { this.text = text; }
    } });
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      getVoices: () => [
        { name: "測試女聲", voiceURI: "test-female", lang: "zh-TW", default: true, localService: true },
        { name: "測試男聲", voiceURI: "test-male", lang: "zh-TW", default: false, localService: true },
      ],
      speak: (u: SpeechSynthesisUtterance) => { w.testUtterance = u; },
      cancel: () => { w.speechCancels = (w.speechCancels ?? 0) + 1; },
    } });
  });
  await page.route(/\/(?:ingest|monitoring)(?:\/|$|\?)/, (route) => route.fulfill({ status: 204 }));
  await openSetup(page, "/quiz/territory");
  await page.getByRole("button", { name: "輔助", exact: true }).click();
  await configure?.(page);
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();
  await page.clock.install({ time: new Date("2026-10-17T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-10-17T12:00:01Z"));
  await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();
  await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();
}

// 不支援、失敗、五秒沒開始等分支在 lib/questions/speech.test.ts
test("先顯示並唸題，唸完才倒數並開放兩隊作答", async ({ page }) => {
  await begin(page);
  const board = page.locator("[data-territory-board]");
  const answers = board.getByRole("button", { name: /隊選/ });
  await expect.poll(() => page.evaluate(() => (window as SpeechWindow).testUtterance?.text)).toBeTruthy();
  await expect(board.getByText("正在唸題目…", { exact: true })).toHaveCount(0);
  await expect(board.getByRole("button", { name: "略過朗讀" })).toHaveCount(0);
  const text = await page.evaluate(() => (window as SpeechWindow).testUtterance?.text);
  expect(text).toBeTruthy();
  await expect(board.getByText(text!, { exact: false })).toHaveCount(2); // 兩隊的題目框各一份
  await page.evaluate(() => {
    const u = (window as SpeechWindow).testUtterance!;
    u.onstart?.({} as SpeechSynthesisEvent);
  });
  await page.clock.runFor(6000);
  await expect(answers).toHaveCount(0);
  await expect(board.getByText("3", { exact: true })).toHaveCount(0);
  const cancelsBeforeEnd = await page.evaluate(() => (window as SpeechWindow).speechCancels);
  await page.evaluate(() => {
    const u = (window as SpeechWindow).testUtterance!;
    u.onend?.({} as SpeechSynthesisEvent);
  });
  await expect(board.getByText("3", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as SpeechWindow).speechCancels)).toBe(cancelsBeforeEnd);
  await expect(board.getByText("倒數後顯示選項", { exact: true })).toHaveCount(0);
  await expect(board.getByText(text!, { exact: false })).toHaveCount(2); // 兩隊的題目框各一份
  await page.clock.runFor(1000);
  await expect(board.getByText("2", { exact: true })).toBeVisible();
  await page.clock.runFor(1000);
  await expect(board.getByText("1", { exact: true })).toBeVisible();
  await expect(answers).toHaveCount(0);
  await page.clock.runFor(1000);
  await expect(answers).toHaveCount(4);
  await board.getByRole("button", { name: "藍隊選 是", exact: true }).click();
  await page.clock.runFor(2300);
  await expect.poll(() => page.evaluate(() => (window as SpeechWindow).testUtterance?.text)).not.toBe(text);
  await expect(answers).toHaveCount(0);
  await expect(board.getByText(text!, { exact: false })).toHaveCount(0);
  await page.getByRole("button", { name: "重新開始", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "重新開始", exact: true }).click();
  await expect(board.getByText("READY?", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as SpeechWindow).speechCancels)).toBeGreaterThan(0);
  await page.clock.runFor(5000);
  await expect(answers).toHaveCount(0);
});

test("可設定語速與聲音，仍等唸完才倒數，重整後還記得", async ({ page }) => {
  const voice = "test-male";
  await begin(page, async (page) => {
    await expect(page.getByRole("switch", { name: "題目朗讀", exact: true })).toBeChecked();
    await page.getByLabel("朗讀語速", { exact: true }).selectOption("1.2");
    await page.getByLabel("朗讀聲音", { exact: true }).selectOption(voice);
    await page.getByRole("button", { name: "試聽聲音", exact: true }).click();
    expect(await page.evaluate(() => (window as SpeechWindow).testUtterance?.rate)).toBe(1.2);
    const cancels = await page.evaluate(() => (window as SpeechWindow).speechCancels);
    await page.evaluate(() => (window as SpeechWindow).testUtterance!.onend?.({} as SpeechSynthesisEvent));
    expect(await page.evaluate(() => (window as SpeechWindow).speechCancels)).toBe(cancels);
  });
  await expect.poll(() => page.evaluate(() => (window as SpeechWindow).testUtterance?.text)).toMatch(/太陽|地球/);
  expect(await page.evaluate(() => (window as SpeechWindow).testUtterance?.voice?.voiceURI)).toBe(voice);
  await expect(page.getByText("3", { exact: true })).toHaveCount(0);
  await page.evaluate(() => (window as SpeechWindow).testUtterance!.onend?.({} as SpeechSynthesisEvent));
  await expect(page.getByText("3", { exact: true })).toBeVisible();
  // 在單元裡改的只記在這個單元，預設不動
  const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem("question-speech")!).state);
  expect(prefs).toMatchObject({ speechRate: 0.9, voiceURI: "", units: { "/quiz/territory": { speechRate: 1.2, voiceURI: voice } } });
  await page.clock.resume();
  await page.reload();
  await page.getByRole("dialog").waitFor();
  await page.getByRole("button", { name: "輔助", exact: true }).click();
  await expect(page.getByLabel("朗讀語速", { exact: true })).toHaveValue("1.2");
  await expect(page.getByLabel("朗讀聲音", { exact: true })).toHaveValue(voice);
  await expect(page.getByRole("switch", { name: "題目朗讀", exact: true })).toBeChecked();
});

test("關閉題目朗讀時保留音效、直接倒數，選項旁沒有喇叭", async ({ page }) => {
  await begin(page, async (page) => {
    await page.getByRole("switch", { name: "題目朗讀", exact: true }).click();
    await expect(page.getByLabel("朗讀聲音", { exact: true })).toBeDisabled();
  });
  await expect(page.getByText("3", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as SpeechWindow).testUtterance)).toBeUndefined();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("question-speech")!).state.units["/quiz/territory"].reading)).toBe(false);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("territory-game")!).state.sound)).toBe(true);
  const board = page.locator("[data-territory-board]");
  for (const n of ["3", "2", "1"]) {
    await expect(board.getByText(n, { exact: true })).toBeVisible();
    await expect(board.getByRole("button", { name: /隊選/ })).toHaveCount(0);
    await page.clock.runFor(1000);
  }
  await expect(board.getByRole("button", { name: /隊選/ })).toHaveCount(4);
  await expect(board.getByRole("button", { name: /唸選項/ })).toHaveCount(0);
});

test("打開別人的領地戰分享連結，不改動自己的朗讀偏好", async ({ page }) => {
  await page.route(/\/(?:ingest|monitoring)(?:\/|$|\?)/, (route) => route.fulfill({ status: 204 }));
  await page.addInitScript(() => {
    localStorage.setItem("question-speech", JSON.stringify({ state: { reading: true, speechRate: 1.2, voiceURI: "mine", chosen: true }, version: 1 }));
  });
  // 舊連結帶著對方的朗讀設定：關閉朗讀、0.7 倍、對方的聲音
  const hash = await territoryShare.encode({
    bank: null, cap: "hard", names: ["藍隊", "紅隊"], countdown: 3, size: "auto",
    reading: false, speechRate: 0.7, voiceURI: "theirs",
  });
  await page.goto(`/quiz/territory#${hash}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(500);
  const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem("question-speech")!).state);
  expect(prefs).toMatchObject({ reading: true, speechRate: 1.2, voiceURI: "mine" });
});

test("唸完題目出現選項後，按選項右上角的喇叭唸那個選項", async ({ page }) => {
  await begin(page);
  const board = page.locator("[data-territory-board]");
  await expect.poll(() => page.evaluate(() => (window as SpeechWindow).testUtterance?.text)).toBeTruthy();
  await page.evaluate(() => (window as SpeechWindow).testUtterance!.onend?.({} as SpeechSynthesisEvent));
  for (const n of ["3", "2", "1"]) {
    await expect(board.getByText(n, { exact: true })).toBeVisible();
    await page.clock.runFor(1000);
  }
  await expect(board.getByRole("button", { name: /隊選/ })).toHaveCount(4);
  await board.getByRole("button", { name: "唸選項「否」", exact: true }).first().click();
  await expect.poll(() => page.evaluate(() => (window as SpeechWindow).testUtterance?.text)).toBe("否");
});
