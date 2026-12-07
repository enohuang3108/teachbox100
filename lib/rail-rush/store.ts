import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Difficulty } from "@/lib/questions/types";
import type { Level } from "./game";

interface RailStore {
  level: Level;
  /** 選用的共用題庫；null 用內建 */
  bankId: string | null;
  cap: Difficulty;
  /** 出題順序：true 依照題庫順序，false 隨機 */
  ordered: boolean;
  sound: boolean;
  setLevel: (level: Level) => void;
  selectBank: (id: string | null) => void;
  setCap: (cap: Difficulty) => void;
  setOrdered: (ordered: boolean) => void;
  setSound: (sound: boolean) => void;
}

export const useRailStore = create<RailStore>()(
  persist(
    (set) => ({
      level: "easy",
      bankId: null,
      cap: "hard",
      ordered: false,
      sound: true,
      setLevel: (level) => set({ level }),
      selectBank: (bankId) => set({ bankId }),
      setCap: (cap) => set({ cap }),
      setOrdered: (ordered) => set({ ordered }),
      setSound: (sound) => set({ sound }),
    }),
    { name: "rail-rush" },
  ),
);
