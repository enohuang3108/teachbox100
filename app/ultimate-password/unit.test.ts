import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_BOUNDS, GRID_SIZES } from "@/lib/ultimate-password/game";
import { DEFAULT_HIGH, firstBoard, SIZES } from "@/components/ultimate-password-lite/unit";

// 啟動程式不能帶進 zustand，存檔的鍵與欄位是自己讀的：這裡擋存檔格式改了、第一格沒跟上
const fake = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const wait = async () => (await import("@/lib/ultimate-password/store"));

describe("終極密碼第一格的石台", () => {
  beforeEach(() => { vi.resetModules(); vi.stubGlobal("localStorage", fake()); vi.stubGlobal("sessionStorage", fake()); vi.stubGlobal("window", globalThis); });

  it("洞數的選項跟遊戲規則一樣", () => {
    expect(SIZES).toEqual([...GRID_SIZES]);
    expect(DEFAULT_HIGH).toBe(DEFAULT_BOUNDS.high);
  });

  it("沒開過用預設；老師改過範圍就照那個範圍", async () => {
    expect(firstBoard()).toMatchObject({ low: 1, high: 100, rangeHigh: 100, playing: false });
    const { useUltimatePasswordStore } = await wait();
    useUltimatePasswordStore.getState().setRange(1, 324);
    expect(firstBoard()).toMatchObject({ low: 1, high: 324, rangeHigh: 324, playing: false });
  });

  it("進行中的那一局：剩下的範圍與放過的石頭", async () => {
    const { useUltimatePasswordProgress } = await wait();
    useUltimatePasswordProgress.setState({ round: { secret: 8, bounds: { low: 1, high: 36 }, range: { low: 5, high: 20 }, endsAt: null }, stones: [4, 21] });
    expect(firstBoard()).toEqual({ low: 1, high: 36, rangeLow: 5, rangeHigh: 20, stones: [4, 21], playing: true });
  });

  it("存檔壞掉就用預設", () => {
    localStorage.setItem("ultimate-password-game", "{");
    sessionStorage.setItem("ultimate-password-progress", "x");
    expect(firstBoard()).toMatchObject({ high: 100, playing: false });
  });
});
