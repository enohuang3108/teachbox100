import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DUEL_MAX, MAX_TEAMS, MIN_TEAMS } from "./rules";

export interface Team {
  id: number;
  name: string;
  score: number;
}

/** groups：每組一格；duel：兩隊 PK，用翻頁記分牌 */
export type Mode = "groups" | "duel";
/** 兩隊 PK 的預設隊名：左紅右藍，跟記分牌的顏色一樣 */
export const DUEL_NAMES = ["紅隊", "藍隊"];
export const STEPS = [1, 2, 5, 10] as const;
/** 復原最多往回幾步 */
const MAX_HISTORY = 50;

const makeTeam = (i: number): Team => ({
  id: i,
  name: `第 ${i + 1} 組`,
  score: 0,
});

interface ScoreboardStore {
  mode: Mode;
  teams: Team[];
  /** 兩隊 PK 的隊名與分數，跟多組分開記，切來切去都還在 */
  duel: Team[];
  /** 一次加減幾分，老師自己選 */
  step: number;
  sound: boolean;
  /** 加減過的分，給「復原」用；不存進裝置，重整就從頭算 */
  history: { id: number; delta: number }[];
  setMode: (mode: Mode) => void;
  setDuelName: (id: number, name: string) => void;
  setTeamCount: (n: number) => void;
  /** 貼名單：一行一個名字，行數就是格數，同一格的分數會留著 */
  setNames: (names: string[]) => void;
  setStep: (n: number) => void;
  setSound: (v: boolean) => void;
  addScore: (id: number, delta: number) => void;
  undo: () => void;
  resetScores: () => void;
}

const change = (teams: Team[], id: number, delta: number) =>
  teams.map((t) => (t.id === id ? { ...t, score: t.score + delta } : t));

/** 現在這個模式的隊伍 */
export const activeTeams = (s: Pick<ScoreboardStore, "mode" | "teams" | "duel">) => (s.mode === "duel" ? s.duel : s.teams);
const activeKey = (s: ScoreboardStore) => (s.mode === "duel" ? "duel" : "teams");

/** 換了格子之後，已經不在的那幾格不能再復原 */
const keep = (s: ScoreboardStore, teams: Team[]) => ({
  teams,
  history: s.mode === "duel" ? s.history : s.history.filter(({ id }) => teams.some((t) => t.id === id)),
});

export const useScoreboardStore = create<ScoreboardStore>()(
  persist(
    (set) => ({
      mode: "groups",
      duel: DUEL_NAMES.map((name, id) => ({ id, name, score: 0 })),
      teams: Array.from({ length: 4 }, (_, i) => makeTeam(i)),
      step: 1,
      sound: true,
      history: [],
      setMode: (mode) => set((s) => (mode === s.mode ? s : { mode, history: [] })),
      setDuelName: (id, name) => set((s) => ({ duel: s.duel.map((t) => (t.id === id ? { ...t, name } : t)) })),
      // 增減組別時保留既有組的名稱與分數，只補尾巴或砍尾巴
      setTeamCount: (n) =>
        set((s) =>
          keep(
            s,
            Array.from(
              { length: Math.min(MAX_TEAMS, Math.max(MIN_TEAMS, n)) },
              (_, i) => s.teams[i] ?? makeTeam(i),
            ),
          ),
        ),
      setNames: (names) =>
        set((s) =>
          keep(
            s,
            names.slice(0, MAX_TEAMS).map((name, i) => ({
              ...(s.teams[i] ?? makeTeam(i)),
              id: i,
              name,
            })),
          ),
        ),
      setStep: (step) => set({ step }),
      setSound: (sound) => set({ sound }),
      addScore: (id, delta) =>
        set((s) => {
          const list = activeTeams(s), score = list.find((t) => t.id === id)?.score ?? 0;
          const moved = s.mode === "duel" ? Math.min(DUEL_MAX, Math.max(0, score + delta)) - score : delta;
          return moved ? { [activeKey(s)]: change(list, id, moved), history: [...s.history, { id, delta: moved }].slice(-MAX_HISTORY) } : s;
        }),
      undo: () =>
        set((s) => {
          const last = s.history.at(-1);
          return last ? { [activeKey(s)]: change(activeTeams(s), last.id, -last.delta), history: s.history.slice(0, -1) } : s;
        }),
      resetScores: () =>
        set((s) => ({ [activeKey(s)]: activeTeams(s).map((t) => ({ ...t, score: 0 })), history: [] })),
    }),
    {
      name: "scoreboard",
      partialize: ({ mode, teams, duel, step, sound }) => ({ mode, teams, duel, step, sound }),
    },
  ),
);
