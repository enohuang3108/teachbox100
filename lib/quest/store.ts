import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Difficulty } from "@/lib/questions/types";
import type { Mode } from "./game";

export const DEFAULT_NAMES: [string, string] = ["紅隊", "藍隊"];

interface QuestStore {
  /** 選用的共用題庫；null 用內建 */
  bankId: string | null;
  cap: Difficulty;
  mode: Mode;
  monsters: number;
  hearts: number;
  /** 固定順序為紅隊、藍隊 */
  names: [string, string];
  sound: boolean;
  selectBank: (id: string | null) => void;
  setCap: (cap: Difficulty) => void;
  setMode: (mode: Mode) => void;
  setMonsters: (monsters: number) => void;
  setHearts: (hearts: number) => void;
  setName: (index: 0 | 1, name: string) => void;
  setSound: (value: boolean) => void;
}

export const useQuestStore = create<QuestStore>()(
  persist(
    (set, get) => ({
      bankId: null,
      cap: "hard",
      mode: "versus",
      monsters: 5,
      hearts: 3,
      names: DEFAULT_NAMES,
      sound: true,
      selectBank: (bankId) => set({ bankId }),
      setCap: (cap) => set({ cap }),
      setMode: (mode) => set({ mode }),
      setMonsters: (monsters) => set({ monsters }),
      setHearts: (hearts) => set({ hearts }),
      setName: (index, name) => {
        const names = [...get().names] as [string, string];
        names[index] = name;
        set({ names });
      },
      setSound: (sound) => set({ sound }),
    }),
    { name: "quest-game" },
  ),
);
