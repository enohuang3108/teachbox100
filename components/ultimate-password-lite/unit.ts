// 終極密碼的自己引擎（主執行緒這一側）。會打進 <head> 的啟動程式，保持很小
import { defineLiteUnit, setupPageView } from "@/lib/gl/lite-unit";
import { SCENE, SCENE_SIZE } from "./generated/scene";

/** 洞的數量（lib/ultimate-password/game.ts 的 GRID_SIZES，app/ultimate-password-lite/unit.test.ts 會檢查一樣） */
export const SIZES = [36, 100, 144, 324];
export const DEFAULT_HIGH = 100;

interface Range { low: number; high: number }
/** worker 第一格要畫的石台 */
export interface FirstBoard { low: number; high: number; rangeLow: number; rangeHigh: number; stones: number[]; playing: boolean }

const stateOf = (storage: Storage, key: string) => JSON.parse(storage.getItem(key) ?? "null")?.state;

/** 洞數照老師設定的範圍、進行中的這一局照密碼剩下的範圍，都要等 React 才讀得到：先從存檔拿，真的盤面到了不一樣再改 */
export function firstBoard(): FirstBoard {
  try {
    const p = stateOf(sessionStorage, "ultimate-password-progress"), round = p?.round as { bounds: Range; range: Range } | null;
    if (round && SIZES.includes(round.bounds.high - round.bounds.low + 1)) return { ...round.bounds, rangeLow: round.range.low, rangeHigh: round.range.high, stones: p.stones ?? [], playing: true };
  } catch {}
  let high = DEFAULT_HIGH;
  try {
    const saved = Number(stateOf(localStorage, "ultimate-password-game")?.high);
    if (SIZES.includes(saved)) high = saved;
  } catch {}
  return { low: 1, high, rangeLow: 1, rangeHigh: high, stones: [], playing: false };
}

/** 設定頁的鏡頭框跟 UltimatePasswordGame 的 frame 一樣；重新整理回到這一局時是遊玩的框，題目框的高度先估一個 */
function view() {
  const v = setupPageView();
  if (!firstBoard().playing) return v;
  return { ...v, insets: v.width >= 768 ? { top: 24, right: 64, bottom: 200, left: 64 } : { top: 80, right: 0, bottom: 0, left: 0 } };
}

export const password = defineLiteUnit({ name: "ultimate-password", scene: { url: SCENE, size: SCENE_SIZE }, view, init: () => ({ first: firstBoard() }) });
