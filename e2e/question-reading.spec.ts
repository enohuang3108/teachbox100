import { openSetup } from "./open-setup";
import { expect, test, type Page } from "@playwright/test";

type SpeechWindow = Window & { spoken?: SpeechSynthesisUtterance[]; cancelled?: number };

// 假的語音：記下每次要唸的句子，由測試決定什麼時候唸完
async function fakeSpeech(page: Page) {
  await page.addInitScript(() => {
    // 朗讀預設是關的：這裡先當成老師在設定頁打開過
    localStorage.getItem("question-speech") ?? localStorage.setItem("question-speech", JSON.stringify({ state: { reading: true, speechRate: 0.9, voiceURI: "", units: {}, chosen: true }, version: 1 }));
    const w = window as SpeechWindow;
    w.spoken = [];
    w.cancelled = 0;
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: class {
      text: string;
      constructor(text: string) { this.text = text; }
    } });
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      getVoices: () => [],
      speak: (u: SpeechSynthesisUtterance) => { w.spoken!.push(u); u.onstart?.({} as SpeechSynthesisEvent); },
      cancel: () => { w.cancelled!++; },
    } });
  });
  await page.route(/\/(?:ingest|monitoring)(?:\/|$|\?)/, (route) => route.fulfill({ status: 204 }));
}

const lastSpoken = (page: Page) => page.evaluate(() => (window as SpeechWindow).spoken!.at(-1)?.text);
const cancelled = (page: Page) => page.evaluate(() => (window as SpeechWindow).cancelled);
const finishSpeaking = (page: Page) =>
  page.evaluate(() => (window as SpeechWindow).spoken!.at(-1)!.onend?.({} as SpeechSynthesisEvent));

test("終極密碼打開設定就停止朗讀，關掉設定再唸一次", async ({ page }) => {
  await fakeSpeech(page);
  await page.goto("/ultimate-password", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "開始遊戲" }).click();
  await expect.poll(() => lastSpoken(page)).toBeTruthy();
  const times = await page.evaluate(() => (window as SpeechWindow).spoken!.length);
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await expect.poll(() => cancelled(page)).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => (window as SpeechWindow).spoken!.length)).toBe(times + 1);
});

test("大富翁音效調到 0 就不朗讀，題目直接可以作答，選項旁沒有喇叭", async ({ page }) => {
  await fakeSpeech(page);
  await page.addInitScript(() => {
    localStorage.setItem("monopoly-audio", JSON.stringify({ state: { bgmVolume: 0.3, sfxVolume: 0 }, version: 0 }));
  });
  await openSetup(page, "/monopoly");
  await page.getByRole("dialog").getByRole("button", { name: "開始遊戲", exact: true }).click();
  await page.evaluate(() => { Math.random = () => 0.1; });
  await page.getByRole("button", { name: "擲骰子", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("答對才能購買")).toBeVisible({ timeout: 15_000 });
  await expect(dialog.getByRole("button", { name: /選 / }).first()).toBeEnabled();
  expect(await lastSpoken(page)).toBeUndefined();
  await expect(dialog.getByRole("button", { name: /唸選項/ })).toHaveCount(0);
});

test("設定頁的預設輔助帶進每個單元；單元自己改過的不受影響", async ({ page }) => {
  await page.goto("/my/settings");
  await page.getByRole("tab", { name: "預設輔助設定" }).click();
  // 兩個都預設關；語速要打開朗讀才能選
  await expect(page.getByRole("switch", { name: "題目朗讀" })).not.toBeChecked();
  await expect(page.getByRole("switch", { name: "顯示注音" })).not.toBeChecked();
  await page.getByRole("switch", { name: "題目朗讀" }).click();
  await page.getByLabel("朗讀語速", { exact: true }).selectOption("1.2");
  await page.getByRole("switch", { name: "顯示注音" }).click();
  await openSetup(page, "/ultimate-password");
  await page.getByRole("button", { name: "輔助", exact: true }).click();
  await expect(page.getByLabel("朗讀語速", { exact: true })).toHaveValue("1.2");
  await expect(page.getByRole("switch", { name: "顯示注音" })).toBeChecked();
  await page.getByLabel("朗讀語速", { exact: true }).selectOption("0.7");
  await page.getByRole("switch", { name: "顯示注音" }).click();
  await openSetup(page, "/quiz/territory");
  await page.getByRole("button", { name: "輔助", exact: true }).click();
  await expect(page.getByLabel("朗讀語速", { exact: true })).toHaveValue("1.2");
  await expect(page.getByRole("switch", { name: "顯示注音" })).toBeChecked();
  // 預設再改，終極密碼留著自己的
  await page.goto("/my/settings");
  await page.getByRole("tab", { name: "預設輔助設定" }).click();
  await page.getByLabel("朗讀語速", { exact: true }).selectOption("1.4");
  await openSetup(page, "/ultimate-password");
  await page.getByRole("button", { name: "輔助", exact: true }).click();
  await expect(page.getByLabel("朗讀語速", { exact: true })).toHaveValue("0.7");
  await expect(page.getByRole("switch", { name: "顯示注音" })).not.toBeChecked();
});

test("圈叉搶答兩隊題目不同，不提供朗讀也不唸題", async ({ page }) => {
  await fakeSpeech(page);
  await openSetup(page, "/quiz/morris");
  await page.getByRole("button", { name: "輔助", exact: true }).click();
  await expect(page.getByRole("switch", { name: "顯示注音" })).toBeVisible();
  await expect(page.getByRole("region", { name: "題目朗讀設定" })).toHaveCount(0);
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();
  await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();
  await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();
  await expect(page.locator('[data-morris-lane="red"] p.zhuyin-text')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: /唸題目/ })).toHaveCount(0);
  expect(await page.evaluate(() => (window as SpeechWindow).spoken!.length)).toBe(0);
});

test("終極密碼先唸題目，唸完才開放作答，再按選項右上角的喇叭唸那個選項", async ({ page }) => {
  await fakeSpeech(page);
  await page.addInitScript(() => { Math.random = () => 0.11; });
  await page.goto("/ultimate-password", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "開始遊戲" }).click();
  const question = page.getByRole("region", { name: "全班題目" }).getByRole("heading");
  await expect.poll(() => lastSpoken(page)).toBe(await question.textContent());
  const answer = page.getByRole("button", { name: "是", exact: true });
  await expect(answer).toBeDisabled();
  const speaker = page.getByRole("button", { name: /^唸選項「/ }).first();
  await expect(speaker).toBeDisabled();
  await finishSpeaking(page);
  await expect(answer).toBeEnabled();
  const label = await speaker.getAttribute("aria-label");
  await speaker.click();
  await expect.poll(() => lastSpoken(page)).toBe(label!.slice(4, -1));
  // 答題後回饋特效蓋上來，喇叭跟著收掉，不會露在特效外
  await page.getByRole("button", { name: label!.slice(4, -1), exact: true }).click();
  await expect(page.getByRole("button", { name: /^唸選項「/ })).toHaveCount(0);
});

test("大富翁先唸題目，唸完才開放作答，再按選項右上角的喇叭唸那個選項", async ({ page }) => {
  await fakeSpeech(page);
  await openSetup(page, "/monopoly");
  await page.getByRole("dialog").getByRole("button", { name: "開始遊戲", exact: true }).click();
  await page.evaluate(() => { Math.random = () => 0.1; });
  await page.getByRole("button", { name: "擲骰子", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("答對才能購買")).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => lastSpoken(page)).toBeTruthy();
  const answers = dialog.getByRole("button", { name: /選 / });
  await expect(answers.first()).toBeDisabled();
  const speaker = dialog.getByRole("button", { name: /^唸選項「/ }).first();
  await expect(speaker).toBeDisabled();
  await finishSpeaking(page);
  await expect(answers.first()).toBeEnabled();
  const label = await speaker.getAttribute("aria-label");
  await speaker.click();
  await expect.poll(() => lastSpoken(page)).toBe(label!.slice(4, -1));
});
