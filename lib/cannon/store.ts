import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Difficulty } from "@/lib/questions/types";
import { DEFAULT_DURABILITY, nearestDurability } from "./game";

export const DEFAULT_NAMES: [string, string] = ["紅隊", "藍隊"];

interface CannonStore {
  /** 選用的共用題庫；null 用內建 */
  bankId: string | null;
  cap: Difficulty;
  durability: number;
  /** 固定順序為紅隊、藍隊 */
  names: [string, string];
  sound: boolean;
  selectBank: (id: string | null) => void;
  setCap: (cap: Difficulty) => void;
  setDurability: (durability: number) => void;
  setName: (index: 0 | 1, name: string) => void;
  setSound: (value: boolean) => void;
}

export const useCannonStore = create<CannonStore>()(
  persist(
    (set, get) => ({
      bankId: null,
      cap: "hard",
      durability: DEFAULT_DURABILITY,
      names: DEFAULT_NAMES,
      sound: true,
      selectBank: (bankId) => set({ bankId }),
      setCap: (cap) => set({ cap }),
      setDurability: (durability) => set({ durability }),
      setName: (index, name) => {
        const names = [...get().names] as [string, string];
        names[index] = name;
        set({ names });
      },
      setSound: (sound) => set({ sound }),
    }),
    {
      name: "cannon-game",
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<CannonStore>;
        return { ...current, ...saved, durability: nearestDurability(saved.durability ?? current.durability) };
      },
    },
  ),
);
