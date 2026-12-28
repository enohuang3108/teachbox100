import { describe, expect, it } from "vitest";
import { createStallWatch, FROZEN_MS, isQuickReload, START_MS } from "./stall-watch";

/** 每秒檢查一次，回傳第一次判定停住的時間與種類 */
function run(watch: ReturnType<typeof createStallWatch>, from: number, to: number, awake = true) {
  const found: [number, string][] = [];
  for (let t = from; t <= to; t += 1000) { const kind = watch.check(t, awake); if (kind) found.push([t, kind]); }
  return found;
}

describe("3D 引擎停住的判斷", () => {
  it("一直有回報就不算", () => {
    const watch = createStallWatch(0, true);
    for (let t = 1000; t <= 30_000; t += 1000) { watch.beat(t); expect(watch.check(t, true)).toBeNull(); }
  });
  it("畫過之後沒有回報，只報一次；恢復時說停了多久，再停再報", () => {
    const watch = createStallWatch(0, true);
    expect(run(watch, 1000, 20_000)).toEqual([[FROZEN_MS, "frozen"]]);
    expect(watch.beat(21_000)).toBe(21_000);
    expect(watch.beat(22_000)).toBeNull();
    expect(run(watch, 21_000, 30_000)).toEqual([[27_000, "frozen"]]);
  });
  it("從沒畫過要等比較久", () => {
    expect(run(createStallWatch(0, false), 1000, 30_000)).toEqual([[START_MS, "never-started"]]);
  });
  it("分頁或畫布看不到的時間不算，回來重新計時", () => {
    const watch = createStallWatch(0, true);
    expect(run(watch, 1000, 60_000, false)).toEqual([]);
    expect(run(watch, 61_000, 70_000)).toEqual([[65_000, "frozen"]]);
  });
  it("電腦睡著、主執行緒卡住的時間不算", () => {
    const watch = createStallWatch(0, true);
    watch.check(1000, true);
    expect(watch.check(600_000, true)).toBeNull();
    expect(watch.check(601_000, true)).toBeNull();
  });
});

describe("進頁面沒多久就重新整理", () => {
  const left = { path: "/draw/gacha", at: 100_000, age: 8000 };
  it("同一頁、剛進來就重整才算", () => {
    expect(isQuickReload(left, 101_000, "/draw/gacha")).toBe(true);
    expect(isQuickReload(left, 101_000, "/draw/wheel")).toBe(false);
    expect(isQuickReload({ ...left, age: 60_000 }, 101_000, "/draw/gacha")).toBe(false);
    expect(isQuickReload(left, 200_000, "/draw/gacha")).toBe(false);
  });
});
