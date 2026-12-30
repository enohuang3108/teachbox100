import { followOtherTabs, newer, noteRemoved } from "@/lib/library/state";
import { create } from "zustand";
import { persist } from "zustand/middleware";

/** 老師存的一份名單：學生、獎品、題號都可以。抽籤工具與計分板共用，存在這台裝置 */
export interface Roster {
  id: string;
  title: string;
  names: string[];
  updatedAt: number;
}

/** 老師自己新增的名單上限，登入後雲端也是這個數 */
export const MAX_ROSTERS = 10;
/** 一份最多幾個 */
export const MAX_ROSTER = 60;
export const MAX_NAME = 20;

export type RosterDraft = Pick<Roster, "title" | "names"> & { id?: string };

/** 一行一個，去頭尾空白、丟空行；同名同姓照留 */
export const parseNames = (text: string) =>
  text
    .split(/\r?\n/)
    .map((name) => name.trim())
    .filter(Boolean);

/** 存之前要改的地方；沒問題是 null。others 是別份的名稱 */
export function rosterError({ title, names }: RosterDraft, others: string[] = []): string | null {
  if (!title.trim()) return "名單名稱還沒填";
  if (others.includes(title.trim())) return `已經有「${title.trim()}」了，換一個名稱`;
  if (!names.length) return "至少要有 1 個";
  if (names.length > MAX_ROSTER) return `最多 ${MAX_ROSTER} 個，現在有 ${names.length} 個`;
  const long = names.find((name) => Array.from(name).length > MAX_NAME);
  return long ? `「${long}」超過 ${MAX_NAME} 個字` : null;
}

interface RosterLibrary {
  rosters: Roster[];
  /** 有 id 是改那一份，沒有是新增 */
  saveRoster: (draft: RosterDraft) => void;
  removeRoster: (id: string) => void;
}

export const useRosterLibrary = create<RosterLibrary>()(
  persist(
    (set) => ({
      rosters: [],
      saveRoster: ({ id = crypto.randomUUID(), title, names }) =>
        set(({ rosters }) => {
          const saved = { id, title: title.trim(), names, updatedAt: newer(rosters.find((r) => r.id === id)?.updatedAt) };
          // 順序不動，老師才記得哪一份在哪裡
          return { rosters: rosters.some((r) => r.id === id) ? rosters.map((r) => (r.id === id ? saved : r)) : [...rosters, saved] };
        }),
      removeRoster: (id) => {
        noteRemoved("roster", id);
        set(({ rosters }) => ({ rosters: rosters.filter((r) => r.id !== id) }));
      },
    }),
    { name: "class-rosters" },
  ),
);
followOtherTabs(useRosterLibrary);
