import { describe, expect, it } from "vitest";
import { createPace } from "./pace";

/** 跑 seconds 秒，每格多久由畫質決定；回傳換過的階數 */
function play(msAt: (level: number) => number, { start = 0, seconds = 40, pace = createPace(start), from = 1, level = start }: { level?: number; start?: number; seconds?: number; pace?: ReturnType<typeof createPace>; from?: number } = {}) {
  const changes: number[] = [];
  let now = from;
  for (; now < from + seconds * 1000; now += msAt(level)) { const next = pace.step(now); if (next !== null) changes.push((level = next)); }
  return { changes, level, now, pace };
}

describe("跑不動就降畫質", () => {
  it("每秒 60、50 格的裝置不動", () => {
    expect(play(() => 16.7).changes).toEqual([]);
    expect(play(() => 20).changes).toEqual([]);
  });
  it("卡在每秒 30 格、降一階就順：5 秒內降，停在那一階", () => {
    const run = play((level) => [33, 17, 14][level], { seconds: 25 });
    expect(run.changes).toEqual([1]);
    expect(play((level) => [33, 17, 14][level], { seconds: 5 }).changes).toEqual([1]);
  });
  it("第 1 階沒差、第 2 階才順：停在第 2 階（1080p 白板第 1 階只縮陰影）", () => {
    expect(play((level) => [33, 33, 18][level], { seconds: 25 }).changes).toEqual([1, 2]);
  });
  it("降一階有好一點但還是慢，再往下試；沒用就回到有用的那一階", () => {
    expect(play((level) => [40, 30, 22][level], { seconds: 25 }).changes).toEqual([1, 2]);
    expect(play((level) => [40, 30, 30][level]).changes).toEqual([1, 2, 1]);
  });
  it("30 Hz 螢幕、卡在 CPU：試過沒用就升回原本的畫質，不再試", () => {
    expect(play(() => 33.3, { seconds: 120 }).changes).toEqual([1, 2, 0]);
    expect(play(() => 33.3, { start: 1, seconds: 120 }).changes).toEqual([2, 1]);
  });
  it("一直慢到每秒 20 格以下：一路降，不試著升", () => {
    expect(play(() => 50, { seconds: 120 }).changes).toEqual([1, 2]);
  });
  it("偶爾卡一下不算", () => {
    let n = 0;
    expect(play(() => (++n % 300 === 0 ? 400 : 16.7), { seconds: 60 }).changes).toEqual([]);
  });
  it("切走分頁再回來，好電腦不會被降", () => {
    const run = play(() => 16.7, { seconds: 10 });
    expect(play(() => 16.7, { pace: run.pace, from: run.now + 60_000 }).changes).toEqual([]);
  });

  it("只是電腦剛好在忙：忙完連續順 30 秒升一階，一路升回原本的畫質，之後不再動", () => {
    const busy = play(() => 50, { seconds: 10 });
    expect(busy.changes).toEqual([1, 2]);
    const after = play(() => 16.7, { pace: busy.pace, from: busy.now, level: 2, seconds: 300 });
    expect(after.changes).toEqual([1, 0]);
    expect(play(() => 16.7, { pace: busy.pace, from: busy.now + 300_000, level: 0, seconds: 25 }).changes).toEqual([]);
  });
  it("真的弱機：試升兩次都不順就停在低畫質，每次不順不超過 3 秒", () => {
    let blurFree = 0;
    const run = play((level) => { const ms = [33, 17, 14][level]; if (level === 0) blurFree += ms; return ms; }, { seconds: 1200 });
    expect(run.changes).toEqual([1, 0, 1, 0, 1]);
    // 一開始判斷約 4.2 秒，加上兩次試升
    expect(blurFree).toBeLessThan(4300 + 2 * 3000);
  });
  it("升回去撐了一陣子又不順，也算一次失敗，不會一直來回", () => {
    let t = 0;
    // 每分鐘有 20 秒很忙
    const run = play((level) => { const ms = t % 60_000 < 20_000 && level === 0 ? 33 : 16.7; t += ms; return ms; }, { seconds: 3600 });
    expect(run.changes.filter((level) => level === 0).length).toBeLessThanOrEqual(2);
    expect(run.level).toBe(1);
  });
  it("30 Hz 螢幕忙過之後也升得回來", () => {
    const usual = play(() => 33.3, { seconds: 30 });
    const busy = play(() => 60, { pace: usual.pace, from: usual.now, seconds: 10 });
    expect(busy.level).toBe(2);
    expect(play(() => 33.3, { pace: usual.pace, from: busy.now, level: 2, seconds: 120 }).level).toBe(0);
  });
  it("記憶體小的裝置從第 1 階開始，不會升超過", () => {
    expect(play(() => 16.7, { start: 1, seconds: 300 }).changes).toEqual([]);
  });
});
