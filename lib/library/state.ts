import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Assist } from "./assist";
import type { LessonLinks } from "./items";
import type { ThemeKey } from "@/components/home/theme-key";
import type { Sharing } from "./bank-code";
import type { Kind } from "./items";

export interface SyncUser {
  id: string;
  email: string;
  name: string;
  image: string | null;
}

/** 這台裝置同步到哪裡。登入過才有 user */
export interface SyncState {
  user: SyncUser | null;
  cursor: number;
  /** 雲端已經有的那一版：`bank:<id>` → updatedAt */
  known: Record<string, number>;
  /** 老師親手刪掉、還沒告訴雲端的。資料單純不見（清快取）不會進來，雲端才不會跟著被清掉 */
  removed: Record<string, number>;
  /** 雲端有、這台放不下的課程：`lesson:<id>` → 雲端那一版。記著才不會每次都當成弄丟了，從頭再抓 */
  skipped: Record<string, number>;
  /** 自己的題庫各自的代碼，跟著每次同步更新 */
  sharing: Sharing;
  /** 自己的課程各自的分享連結，跟著每次同步更新 */
  links?: LessonLinks;
  /** 帳號記得的場景配色；這台選的跟它不同，就是還沒告訴雲端 */
  theme: ThemeKey | null;
  /** 帳號記得的預設輔助設定，用法同上 */
  assist?: Assist | null;
}
export const NOBODY: SyncState = { user: null, cursor: 0, known: {}, removed: {}, skipped: {}, sharing: { author: "", byDefault: null, player: "", mine: {}, banks: {} }, links: {}, theme: null, assist: null };

export const useSyncState = create<SyncState>()(persist(() => NOBODY, { name: "library-sync" }));

interface SyncView {
  status: "idle" | "syncing" | "failed" | "expired";
  /** 太大或超過份數上限、只留在這台的 */
  over: number;
  /** 剛登入，這台原本就有東西：等老師決定要不要加進帳號、題庫要不要共享。都是 0 就只問共享 */
  asking: { lessons: number; banks: number; rosters: number; byDefault: boolean } | null;
  /** 剛才選了不加入：這台原本的東西已經收起來，等登入的分享不能再存進帳號 */
  declined: boolean;
  /** 正在確認登出或刪除帳號；left 是還沒同步的改動數，user 是問的當下畫面上那一位 */
  /** 剛發現登入過期，等老師選重新登入或先不同步；left 是還沒同步的改動數 */
  expired: { left: number } | null;
  /** 登入成另一個帳號，但上一位還有沒同步的改動：等他決定 */
  switching: { from: string; to: string; left: number } | null;
  leaving: { act: "out" | "delete"; left: number; user: SyncState["user"] } | null;
}
/** 畫面要的狀態，不存起來。頂列每頁都有，所以放在這個輕的檔，同步引擎（sync.ts）用到才載 */
export const useSync = create<SyncView>()(() => ({ status: "idle", over: 0, asking: null, declined: false, expired: null, switching: null, leaving: null }));

/** 去登入到登入處理完之間：中途換頁也要接著做完，不然這台會當成沒登入。做完、沒登入成都拿掉 */
export const ARRIVING = "sync-arriving";
export const arriving = () => location.search.includes("signed-in") || sessionStorage.getItem(ARRIVING) !== null;

/**
 * 這一份現在的時間，一定比原本的新。雲端用它比哪一份較新，但學校的電腦時鐘常常慢：
 * 直接用這台的時間，剛存的會被當成比較舊，過幾秒又變回去
 */
export const newer = (...than: (number | undefined)[]) => Math.max(Date.now(), ...than.map((at) => (at ?? 0) + 1));

export function noteRemoved(kind: Kind, id: string) {
  if (!useSyncState.getState().user) return;
  useSyncState.setState((s) => ({ removed: { ...s.removed, [`${kind}:${id}`]: newer(s.known[`${kind}:${id}`]) } }));
}

/** 復原刪除：當成剛改過，比雲端的刪除紀錄新 */
export function noteRestored<T extends { id: string; updatedAt: number }>(kind: Kind, item: T): T {
  const key = `${kind}:${item.id}`;
  const { known, removed: { [key]: gone, ...removed } } = useSyncState.getState();
  useSyncState.setState({ removed });
  return { ...item, updatedAt: newer(item.updatedAt, gone, known[key]) };
}

/** 別的分頁改了就跟上；不跟的話，這個分頁下次存檔會蓋掉那邊新增的 */
export function followOtherTabs(store: { persist: { rehydrate: () => unknown; getOptions: () => { name?: string } } }) {
  globalThis.window?.addEventListener?.("storage", (event) => {
    if (event.key === store.persist.getOptions().name) void store.persist.rehydrate();
  });
}
followOtherTabs(useSyncState);
