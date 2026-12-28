import { openSetup } from "./open-setup";
import { expect, test, type Page } from "@playwright/test";

// 3D 一直在動，軟體算圖會慢；本機用真的 GPU
if (process.platform === "darwin") test.use({ launchOptions: { args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] } });

/** 記下頁面上每個音檔（不算循環的背景音樂）什麼時候響、最後一次按是什麼時候。一個檔一個 AudioBuffer，靠長度認得是哪一個 */
async function listen(page: Page, path: string, names: string[], scene = false, playing = false) {
  await page.addInitScript(() => {
    const qa = { heard: [] as { seconds: number; at: number }[], pressed: 0 };
    Object.assign(window, { qa });
    // 有的按鈕放開手指就算按了，比 click 早
    for (const type of ["pointerup", "click"]) addEventListener(type, () => { qa.pressed = performance.now(); }, true);
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && !this.loop) qa.heard.push({ seconds: this.buffer.duration, at: performance.now() - qa.pressed });
      return start.apply(this, args);
    };
  });
  // playing：存檔裡這一局還在，直接回到遊戲、沒有設定卡
  if (playing) await page.goto(path, { waitUntil: "domcontentloaded" });
  else await openSetup(page, path, undefined, scene);
  const lengths = await page.evaluate(async (names) => {
    const context = new AudioContext();
    return Promise.all(names.map(async (name) => {
      const file = await fetch(`/sounds/${name}.mp3`).then((response) => response.arrayBuffer());
      return [name, (await context.decodeAudioData(file)).duration] as const;
    }));
  }, names);
  /** 響過的音檔，at 是最後一次按之後幾毫秒 */
  return async () => {
    const list = await page.evaluate(() => (window as unknown as { qa: { heard: { seconds: number; at: number }[] } }).qa.heard);
    return list.flatMap(({ seconds, at }) => {
      const name = lengths.find(([, length]) => Math.abs(length - seconds) < 0.005)?.[0];
      return name ? [{ name, at }] : [];
    });
  };
}

test("扭蛋機：掉到地上那一刻響、按打開就響", async ({ page }) => {
  const heard = await listen(page, "/draw/gacha", ["gacha-turn", "gacha-drop", "gacha-open"]);
  await page.getByRole("button", { name: "開始", exact: true }).click();
  await page.getByRole("button", { name: "轉扭蛋", exact: true }).click();
  await expect.poll(async () => (await heard()).map((s) => s.name)).toEqual(["gacha-turn", "gacha-drop"]);
  const [turn, drop] = await heard();
  expect(turn.at).toBeLessThan(200);
  expect(drop.at).toBeGreaterThan(1050);
  expect(drop.at).toBeLessThan(1500);

  await page.getByRole("button", { name: "打開", exact: true }).click();
  await expect.poll(async () => (await heard()).map((s) => s.name)).toEqual(["gacha-turn", "gacha-drop", "gacha-open"]);
  expect((await heard())[2].at).toBeLessThan(500);
});

test("爬格子：彈珠一顆比一顆高、停在最高音，彈簧放開才響發射，到底響一次", async ({ page }) => {
  test.slow();
  const steps = [1, 2, 3, 4, 5, 6].map((step) => `ladder-load-${step}`);
  const heard = await listen(page, "/draw/ladder", [...steps, "ladder-turn", "ladder-launch", "ladder-finish"], true);
  const names = async () => (await heard()).map((s) => s.name);
  await page.getByRole("button", { name: "開始", exact: true }).click();
  const ready = [...steps, "ladder-turn"];
  await expect.poll(names, { timeout: 15_000 }).toEqual(ready);
  await page.getByRole("button", { name: "爬下一位" }).click();
  await expect.poll(names, { timeout: 30_000 }).toEqual([...ready, "ladder-launch", "ladder-finish", "ladder-turn"]);
  const launch = (await heard())[7];
  expect(launch.at).toBeGreaterThan(400);
  expect(launch.at).toBeLessThan(700);
});

test("勇者大冒險：按下答案就響那一招，答錯響被怪物打到", async ({ page }) => {
  test.slow();
  await page.addInitScript(() => {
    const questions = [1, 2, 3].map((n) => ({ id: `q-${n}`, type: "choice", text: `題目 ${n}`, options: ["正確", "錯誤"], answer: "正確", explanation: "", difficulty: "easy" }));
    localStorage.setItem("question-banks", JSON.stringify({ state: { banks: [{ id: "b", title: "測試", questions, off: [], updatedAt: 1 }] }, version: 0 }));
    localStorage.setItem("quest-game", JSON.stringify({ state: { bankId: "b", cap: "hard", monsters: 3, hearts: 3, sound: true }, version: 2 }));
  });
  const heard = await listen(page, "/quiz/quest", ["quest-slash", "quest-smash", "quest-hurt", "quest-hurt-quick"], true);
  const names = async () => (await heard()).map((s) => s.name);
  await page.getByRole("button", { name: "開始闖關", exact: true }).click();
  await page.getByRole("button", { name: "開始挑戰", exact: true }).click();
  await page.getByRole("button", { name: /^疾風斬/ }).click({ timeout: 20_000 });
  await page.getByRole("button", { name: "正確", exact: true }).click();
  await expect.poll(names).toEqual(["quest-slash"]);
  expect((await heard())[0].at).toBeLessThan(200);
  await page.getByRole("button", { name: "下一題", exact: true }).click();
  await page.getByRole("button", { name: /^冰晶槍/ }).click();
  await page.getByRole("button", { name: "錯誤", exact: true }).click();
  await expect.poll(names).toEqual(["quest-slash", "quest-hurt-quick"]);
});

test("終極密碼：石頭放進洞響一次，時間到整段爆炸響一次", async ({ page }) => {
  test.slow();
  await page.addInitScript(() => {
    if (sessionStorage.getItem("ultimate-password-progress")) return;
    const question = { id: "e2e", type: "choice", text: "測試題目", options: ["正確", "錯誤"], answer: "正確", explanation: "", difficulty: "easy" };
    const range = { low: 1, high: 36 };
    localStorage.setItem("question-speech", JSON.stringify({ state: { reading: false }, version: 0 }));
    localStorage.setItem("ultimate-password-game", JSON.stringify({ state: { bankId: null, cap: "hard", ordered: true, sound: true, ...range, minutes: 1 }, version: 2 }));
    sessionStorage.setItem("ultimate-password-progress", JSON.stringify({ state: { question, questionDeck: null, round: { secret: 20, range, bounds: range, endsAt: Date.now() + 18_000 }, answerAccepted: true, numberGuess: null, stones: [], answerNumber: null, timeUp: false }, version: 0 }));
  });
  const heard = await listen(page, "/ultimate-password", ["password-put", "password-boom"], true, true);
  const names = async () => (await heard()).map((s) => s.name);
  const hole = page.locator('[data-hole="10"]');
  await hole.click({ timeout: 20_000 });
  await expect(hole).toHaveAttribute("aria-pressed", "true");
  await hole.click();
  await expect.poll(names).toEqual(["password-put"]);
  await expect(page.getByText("時間到，爆炸了！", { exact: true })).toBeVisible({ timeout: 40_000 });
  await expect.poll(names).toEqual(["password-put", "password-boom"]);
});

test("計時器：時間到只響一次，再調音效也不重響", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("timer", JSON.stringify({ state: { seconds: 1 }, version: 0 })));
  const heard = await listen(page, "/timer", ["timer-ring"]);
  await page.getByRole("dialog").getByRole("button", { name: "開始", exact: true }).click();
  await expect(page.getByRole("button", { name: "再一次", exact: true })).toBeVisible();
  await expect.poll(async () => (await heard()).length).toBe(1);
  await page.getByRole("button", { name: "聲音設定", exact: true }).click();
  await page.getByRole("button", { name: "關閉音效" }).click();
  await page.getByRole("button", { name: "開啟音效" }).click();
  await page.waitForTimeout(1200);
  expect((await heard()).length).toBe(1);
});

test("翻牌配對：翻一張響一次，關掉音效就不響", async ({ page }) => {
  await page.addInitScript(() => {
    const deck = ["甲", "乙"].map((face) => ({ id: face, faces: [`${face}一`, `${face}二`], sameFace: false }));
    localStorage.setItem("memory-game", JSON.stringify({ state: { deck, preview: false, sound: true }, version: 0 }));
  });
  const heard = await listen(page, "/memory", ["memory-flip"]);
  const flip = (face: string) => page.locator("button.memory-card").filter({ hasText: face }).click();
  await page.getByRole("button", { name: "開始遊戲", exact: true }).click();
  await flip("甲一");
  await flip("甲二");
  await expect.poll(async () => (await heard()).length).toBe(2);

  await page.getByRole("button", { name: "聲音設定", exact: true }).click();
  await page.getByRole("button", { name: "關閉音效" }).click();
  await page.keyboard.press("Escape");
  await flip("乙一");
  await flip("乙二");
  await expect(page.getByText("全部配對完成！", { exact: true })).toBeVisible();
  expect((await heard()).length).toBe(2);
});

test("全線通車：火車真正開動才鳴笛，倒數完還不響，一局只響一次", async ({ page }) => {
  test.slow();
  await page.addInitScript(() => Object.defineProperty(window, "speechSynthesis", { value: undefined }));
  await page.clock.install();
  const heard = await listen(page, "/rail-rush", ["rail-depart", "rail-connect", "rail-crash"]);
  const names = async () => (await heard()).map((s) => s.name);
  await page.clock.pauseAt(Date.now() + 60_000);
  const loaded = page.waitForResponse(/\/sounds\/rail-depart\.mp3/);
  await page.getByRole("button", { name: "開始遊戲", exact: true }).click();
  await loaded;

  const board = page.locator("[data-rail-board]");
  const hold = board.getByText(/火車 \d+ 秒後出發/);
  await expect(board.getByText("3", { exact: true })).toBeVisible();
  // 一秒一個 timer，等畫面換了再推下一秒
  for (const next of ["2", "1", ...Array.from({ length: 20 }, (_, i) => 20 - i).map((n) => `火車 ${n} 秒後出發`)]) {
    await page.clock.fastForward(1000);
    await expect(board.getByText(next, { exact: true })).toBeVisible();
  }
  await page.clock.fastForward(1000);
  await expect(hold).toHaveCount(0);
  await page.clock.fastForward(5900); // 普通車速 6 秒走一格
  await page.waitForTimeout(300);
  expect(await names()).toEqual([]);
  await page.clock.fastForward(200);
  await expect.poll(names).toEqual(["rail-depart"]);

  // 沒鋪鐵軌，一路開到出事：不再鳴笛，出事那一整段只響一次
  const map = page.getByRole("group", { name: "地圖" });
  await expect(async () => {
    await page.clock.fastForward(3000);
    await expect(map).toBeHidden({ timeout: 500 });
  }).toPass();
  await expect.poll(names).toEqual(["rail-depart", "rail-crash"]);
});
