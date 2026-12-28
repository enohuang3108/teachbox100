import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Difficulty } from "@/lib/questions/types";
import { DEFAULT_STAGES, type Level } from "./game";

/** solo：全班看大螢幕同一題；team：學生用平板連線，各答各的 */
export type Mode = "solo" | "team";

interface RailStore {
  mode: Mode;
  /** 單人的遊戲難度；多人固定要兩種材料 */
  level: Exclude<Level, "team">;
  /** 一局闖幾關 */
  stages: number;
  /** 選用的共用題庫；null 用內建 */
  bankId: string | null;
  cap: Difficulty;
  /** 出題順序：true 依照題庫順序，false 隨機 */
  ordered: boolean;
  sound: boolean;
  setMode: (mode: Mode) => void;
  setLevel: (level: Exclude<Level, "team">) => void;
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
      level: "easy",
      stages: DEFAULT_STAGES,
      bankId: null,
      cap: "hard",
      ordered: false,
      sound: true,
      setMode: (mode) => set({ mode }),
      setLevel: (level) => set({ level }),
      setStages: (stages) => set({ stages }),
      selectBank: (bankId) => set({ bankId }),
      setCap: (cap) => set({ cap }),
      setOrdered: (ordered) => set({ ordered }),
      setSound: (sound) => set({ sound }),
    }),
    { name: "rail-rush" },
  ),
);
