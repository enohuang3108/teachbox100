import { followOtherTabs, noteRemoved } from "@/lib/library/state";
import { create } from "zustand";
import { persist } from "zustand/middleware";

/** 我的遊戲：老師取了名字、點一下就能打開的一場。編碼與打開在 ./setup（那裡會載入每個單元的格式） */
export interface Game {
  /** 這層外殼的版本；設定本身的版本在 setup 裡 */
  v: 1;
  id: string;
  title: string;
  /** `SHARE_CODECS` 的 key */
  unit: string;
  /** 跟分享連結同一種編碼，題目拿掉 */
  setup: string;
  /** 選了哪份題庫。只記是哪一份，題庫改了這場跟著用新的；名稱給題庫不見時說明用。null 是內建題庫或不出題的單元 */
  bank: { id: string; title: string } | null;
  updatedAt: number;
}
export type GameDraft = Pick<Game, "title" | "unit" | "setup" | "bank"> & { id?: string };

/** 老師自己存的上限，登入後雲端也是這個數 */
export const MAX_GAMES = 50;
export const MAX_GAME_TITLE = 30;

/** `<單元網址>#game=<id>`：單元頁從這台裝置讀出那一場 */
export const GAME_REF = "game=";
export const gameIdFrom = (hash: string) => (hash.startsWith(`#${GAME_REF}`) ? hash.slice(GAME_REF.length + 1) : null);

export const gameFull = (games: Game[]) => games.length >= MAX_GAMES;
/** 同一個單元裡同名的那一場 */
export const sameNamed = (games: Game[], unit: string, title: string) => games.find((g) => g.unit === unit && g.title === title.trim());

interface GameLibrary {
  games: Game[];
  /** 這次打開網站之後，每個單元最後打開或存過的那一場：再存一次時名字先填好 */
  opened: Record<string, string>;
  /** 有 id 改那一場，沒有是新增，存完排最上面。這台裝置放不下就維持原樣、回 false（翻牌照片幾場就會碰到瀏覽器的上限） */
  saveGame: (draft: GameDraft) => boolean;
  removeGame: (id: string) => void;
}

export const useGameLibrary = create<GameLibrary>()(
  persist(
    (set, get) => ({
      games: [],
      opened: {},
      saveGame: ({ id = crypto.randomUUID(), title, unit, setup, bank }) => {
        const { games, opened } = get();
        const saved: Game = { v: 1, id, title: title.trim(), unit, setup, bank, updatedAt: Date.now() };
        try {
          set({ games: [saved, ...games.filter((g) => g.id !== id)], opened: { ...opened, [unit]: id } });
          return true;
        } catch {
          set({ games, opened });
          return false;
        }
      },
      removeGame: (id) => {
        noteRemoved("game", id);
        set(({ games }) => ({ games: games.filter((g) => g.id !== id) }));
      },
    }),
    { name: "my-games", partialize: ({ games }) => ({ games }) },
  ),
);
followOtherTabs(useGameLibrary);
