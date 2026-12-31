// 抽籤六頁的自己引擎（主執行緒這一側）。會打進 <head> 的啟動程式，保持很小。
// 六頁共用一個 worker、一張畫布；第一個鏡頭由要去的網址決定（預熱時 location 還在舊頁）。
import { screenSize } from "@/lib/gl/early";
import { defineLiteUnit, setupPageView } from "@/lib/gl/lite-unit";
import { SCENE, SCENE_SIZE } from "./generated/scene";

export const DRAW_BASE = "/draw";
const viewOf = (path: string) => path.slice(DRAW_BASE.length + 1) || "island";

/** 分類頁：畫布是整個視窗，鏡頭框同 DrawHub 的 FRAME */
const hubView = () => {
  const { width, height } = screenSize(), desktop = width >= 768;
  return { width, height, dpr: devicePixelRatio || 1, insets: { top: desktop ? 80 : 208, right: 0, bottom: 32, left: 0 } };
};
/** 設定頁：同 DrawStage 的 SETUP_FRAME；手機的舞台先藏著，高度扣掉頂列 */
const toolView = () => {
  const { width, height } = screenSize();
  return { ...setupPageView(), height: width >= 768 ? height : height - 80 };
};

export const draw = defineLiteUnit({
  name: "draw",
  scene: { url: SCENE, size: SCENE_SIZE },
  view: (path) => (viewOf(path) === "island" ? hubView() : toolView()),
  // seed 同 lib/draw/balls.ts 的 pageSeed；不 import，啟動程式才不會變大
  init: (path) => ({ view: viewOf(path), seed: Math.floor(performance.timeOrigin) | 0 }),
});
