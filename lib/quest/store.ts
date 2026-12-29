import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Difficulty, Question } from "@/lib/questions/types";
import { HEART_OPTIONS, MONSTER_OPTIONS, type Run } from "./game";

/** 選項裡最接近的那個：舊版的 8 隻怪、1 顆心換成現在有的 */
const nearest = (options: readonly number[], value: number) =>
  options.reduce((best, option) => (Math.abs(option - value) < Math.abs(best - value) ? option : best));

interface QuestStore {
  /** 選用的共用題庫；null 用內建 */
  bankId: string | null;
  cap: Difficulty;
  /** 關卡數（Boss 另外算） */
  monsters: number;
  hearts: number;
  sound: boolean;
  selectBank: (id: string | null) => void;
  setCap: (cap: Difficulty) => void;
  setMonsters: (monsters: number) => void;
  setHearts: (hearts: number) => void;
  setSound: (value: boolean) => void;
}

/** v0 是兩隊比賽／合作的版本：拿掉模式與隊名，關卡數與心數換成現在的選項 */
export function migrateQuest(persisted: unknown, version: number): Record<string, unknown> {
  const state = (persisted ?? {}) as Record<string, unknown>;
  if (version >= 2) return state;
  const { mode: _mode, names: _names, ...rest } = state;
  return {
    ...rest,
    monsters: nearest(MONSTER_OPTIONS, Number(state.monsters) || 3),
    hearts: nearest(HEART_OPTIONS, Number(state.hearts) || 3),
  };
}

export const useQuestStore = create<QuestStore>()(
  persist(
    (set) => ({
      bankId: null,
      cap: "hard",
      monsters: 3,
      hearts: 3,
      sound: true,
      selectBank: (bankId) => set({ bankId }),
      setCap: (cap) => set({ cap }),
      setMonsters: (monsters) => set({ monsters }),
      setHearts: (hearts) => set({ hearts }),
      setSound: (sound) => set({ sound }),
    }),
    { name: "quest-game", version: 2, migrate: migrateQuest as never },
  ),
);

/**
 * 進行中的這一局與它開始時的設定。存 sessionStorage：投影時誤按重新整理接著打，
 * 關掉分頁才清空 —— 下一堂課打開是新的一局。
 */
export interface RoundSetup {
  bankId: string | null;
  cap: Difficulty;
  monsters: number;
  hearts: number;
}

interface QuestProgress {
  run: Run | null;
  setup: RoundSetup | null;
  /** 這一局的題目。題庫半路被改掉或換成作者的新版，這一局照舊；舊存檔沒有這欄 */
  bank?: Question[];
}

// 舊長路線的木橋沒有綿羊怪。越過木橋的存檔保留原本的對手、血量和題目。
export function migrateProgress(persisted: unknown): QuestProgress {
  const { run, setup, bank } = persisted as QuestProgress;
  return {
    bank,
    setup: setup?.monsters === 5 ? { ...setup, monsters: 6 } : setup,
    run: run?.monsters === 5 ? { ...run, monsters: 6, stage: run.stage > 0 ? run.stage + 1 : 0 } : run,
  };
}

export const useQuestProgress = create<QuestProgress>()(
  persist((): QuestProgress => ({ run: null, setup: null }), {
    name: "quest-progress",
    version: 1,
    migrate: migrateProgress,
    storage: createJSONStorage(() => sessionStorage),
  }),
);
