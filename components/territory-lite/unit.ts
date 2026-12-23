// 領地戰的自己引擎（主執行緒這一側）。會打進 <head> 的啟動程式，保持很小
import { defineLiteUnit, setupPageView } from "@/lib/gl/lite-unit";
import { boardAspect, gridFor } from "@/lib/territory/grid";
import { SCENE, SCENE_SIZE } from "./generated/scene";

const KEY = "territory-grid";
/** 沒開過這頁的裝置：內建題庫、自動大小的格數（lib/territory/grid.test.ts 會檢查還對不對） */
export const DEFAULT_CELLS = 12;

/** 島的大小照題庫與設定變，但那些要等 React 才讀得到：先照上次的格數畫，真的盤面到了不一樣再重蓋 */
function lastGrid() {
  try {
    const cells = Number(localStorage.getItem(KEY));
    if (cells >= 6 && cells <= 400) return gridFor(cells, boardAspect());
  } catch {}
  return gridFor(DEFAULT_CELLS, boardAspect());
}
/** 記下這次的格數（gridFor 的輸入，不是排出來的行列） */
export function rememberCells(cells: number) { try { localStorage.setItem(KEY, String(cells)); } catch {} }

/** 設定頁的鏡頭框跟 TerritoryStage 的 frame 一樣 */
export const territory = defineLiteUnit({ name: "territory", scene: { url: SCENE, size: SCENE_SIZE }, view: setupPageView, init: lastGrid });
