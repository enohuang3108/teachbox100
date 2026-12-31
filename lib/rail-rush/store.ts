import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Difficulty } from "@/lib/questions/types";
import { DEFAULT_STAGES, nearestStages, type Mode, type Speed } from "./game";

interface RailStore {
  /** solo：全班看大螢幕同一題；team：學生用平板連線，各答各的 */
  mode: Mode;
  speed: Speed;
  /** 一局闖幾關 */
  stages: number;
  /** 選用的共用題庫；null 用內建 */
  bankId: string | null;
  cap: Difficulty;
  /** 出題順序：true 依照題庫順序，false 隨機 */
  ordered: boolean;
  sound: boolean;
  setMode: (mode: Mode) => void;
  setSpeed: (speed: Speed) => void;
  setStages: (stages: number) => void;
  selectBank: (id: string | null) => void;
  setCap: (cap: Difficulty) => void;
  setOrdered: (ordered: boolean) => void;
  setSound: (sound: boolean) => void;
}

export const useRailStore = create<RailStore>()(
  persist(
    (set) => ({
      mode: "solo",
      speed: "normal",
      stages: DEFAULT_STAGES,
      bankId: null,
      cap: "hard",
      ordered: false,
      sound: true,
      setMode: (mode) => set({ mode }),
      setSpeed: (speed) => set({ speed }),
      setStages: (stages) => set({ stages }),
      selectBank: (bankId) => set({ bankId }),
      setCap: (cap) => set({ cap }),
      setOrdered: (ordered) => set({ ordered }),
      setSound: (sound) => set({ sound }),
    }),
    {
      name: "rail-rush",
      version: 1,
      // 之前的難度是有沒有材料，跟現在的車速不是同一件事：回到預設
      migrate: (old) => {
        const { level: _level, ...rest } = old as Partial<RailStore> & { level?: string };
        return { ...rest, stages: nearestStages(rest.stages ?? DEFAULT_STAGES) } as RailStore;
      },
    },
  ),
);
