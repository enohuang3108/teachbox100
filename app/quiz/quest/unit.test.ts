import { beforeEach, describe, expect, it, vi } from "vitest";
import { firstView } from "@/components/quest-lite/unit";

// 啟動程式不能帶進 zustand，存檔的鍵與欄位是自己讀的：這裡擋存檔格式改了、第一格沒跟上
const fake = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const store = () => import("@/lib/quest/store");
const setup = { bankId: "b", cap: "hard", monsters: 6, hearts: 3 };
const run = { monsters: 6, hearts: 3, stage: 4, hp: 1, shield: true, life: 2, weapon: null, question: null, feedback: null, result: null, decks: { light: null, heavy: null }, cooldowns: {} };

describe("勇者大冒險第一格的山谷", () => {
  beforeEach(() => { vi.resetModules(); vi.stubGlobal("localStorage", fake()); vi.stubGlobal("sessionStorage", fake()); vi.stubGlobal("window", globalThis); });

  it("沒開過：設定頁的巡禮、3 關；老師選過 6 關就照 6 關", async () => {
    expect(firstView()).toMatchObject({ view: "tour", state: { monsters: 3, stage: 0, result: null } });
    const { useQuestStore } = await store();
    useQuestStore.setState({ monsters: 6 });
    expect(firstView()).toMatchObject({ view: "tour", state: { monsters: 6 } });
  });

  it("等「開始挑戰」時是巡覽，打到一半時回到眼前那一隻", async () => {
    const { useQuestProgress } = await store();
    useQuestProgress.setState({ setup, run: null } as never);
    expect(firstView().view).toBe("ready");
    useQuestProgress.setState({ setup, run } as never);
    expect(firstView()).toEqual({ view: "game", state: { monsters: 6, stage: 4, hp: 1, shield: true, weapon: null, feedback: null, result: null } });
  });

  it("舊的 5 關進度換算成跟 store 一樣的關卡", async () => {
    const { migrateProgress } = await store();
    for (const stage of [0, 1, 4, 5]) {
      const old = { setup: { ...setup, monsters: 5 }, run: { ...run, monsters: 5, stage } };
      sessionStorage.setItem("quest-progress", JSON.stringify({ state: old, version: 0 }));
      const { monsters, stage: want } = migrateProgress(structuredClone(old)).run!;
      expect(firstView().state).toMatchObject({ monsters, stage: want });
    }
  });

  it("存檔壞掉就用預設", () => {
    localStorage.setItem("quest-game", "{");
    sessionStorage.setItem("quest-progress", "x");
    expect(firstView()).toMatchObject({ view: "tour", state: { monsters: 3 } });
  });
});
