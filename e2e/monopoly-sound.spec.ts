import { openSetup } from "./open-setup";
import { expect, test } from "@playwright/test";

// 音檔用 howler 播，一個檔一個 AudioBuffer，靠長度認得是哪一個
const NAMES = ["monopoly-bgm", "gameover", "monopoly-bonus", "monopoly-drum", "monopoly-victory"];

test("大富翁：背景音樂循環，結算的加分、三下與冠軍各響自己的聲音", async ({ page }) => {
  await page.addInitScript(() => {
    const heard: { seconds: number; loop: boolean; node: AudioBufferSourceNode; stopped?: boolean }[] = [];
    Object.assign(window, { qaHeard: heard });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer) heard.push({ seconds: this.buffer.duration, loop: this.loop, node: this });
      return start.apply(this, args);
    };
    const stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.stop = function (...args) {
      for (const sound of heard) if (sound.node === this) sound.stopped = true;
      return stop.apply(this, args);
    };
  });
  await openSetup(page, "/monopoly");
  const lengths = await page.evaluate(async (names) => {
    const context = new AudioContext();
    return Promise.all(names.map(async (name) => {
      const file = await fetch(`/sounds/${name}.mp3`).then((response) => response.arrayBuffer());
      return [name, (await context.decodeAudioData(file)).duration] as const;
    }));
  }, NAMES);
  // 循環的長度要剛好是 16 小節，多一點點就會在接回開頭時頓一下
  expect(lengths[0][1]).toBeCloseTo(32, 3);
  // 音樂看現在正在響的（開發模式會掛兩次，第一次馬上停掉），音效看響過的
  const heard = async (loop: boolean) => {
    const list = await page.evaluate(() => (window as unknown as { qaHeard: { seconds: number; loop: boolean; stopped?: boolean }[] }).qaHeard.map(({ seconds, loop, stopped }) => ({ seconds, loop, stopped })));
    return list.filter((sound) => sound.loop === loop && !(loop && sound.stopped)).flatMap(({ seconds }) => lengths.find(([, length]) => Math.abs(length - seconds) < 0.005)?.[0] ?? []);
  };

  await page.getByRole("button", { name: "開始遊戲", exact: true }).click();
  await expect.poll(() => heard(true)).toEqual(["monopoly-bgm"]);

  // 直接擺成有一項加分的結算局面
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("monopoly-game")!);
    const game = saved.state.game;
    game.phase = "gameover";
    game.settings.bonuses = { land: 500 };
    game.players[0].ownedTiles = [1, 2, 3];
    localStorage.setItem("monopoly-game", JSON.stringify(saved));
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "公佈加分" }).click();
  await expect.poll(() => heard(false)).toEqual(["monopoly-bonus"]);
  await page.getByRole("button", { name: "公佈最終結果" }).click();
  await expect.poll(() => heard(false)).toEqual(["monopoly-bonus", "monopoly-drum", "monopoly-drum", "monopoly-drum", "monopoly-victory"]);
  expect(await heard(true)).toEqual(["gameover"]);
  // 結算音樂的原檔大聲很多，要壓到不蓋過音效
  const award = await page.evaluate(() => (window as unknown as { Howler: { _howls: { _src: string; volume: () => number }[] } }).Howler._howls.find((howl) => howl._src.includes("gameover"))!.volume());
  expect(award).toBeCloseTo(0.3 * 0.25);
});
