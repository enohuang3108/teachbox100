// 首頁的自己引擎（主執行緒這一側）。會打進 <head> 的啟動程式，保持很小
import { savedTheme } from "@/components/home/theme-key";
import { screenSize } from "@/lib/gl/early";
import { defineLiteUnit } from "@/lib/gl/lite-unit";
import { HOME_FIELD, HOME_REST, HOME_REST_SIZE, HOME_SCENE, HOME_SCENE_SIZE } from "./generated/scene";

/** 3D 起不來（不支援、顯示卡不給、引擎出錯，含畫到一半顯示卡被收走）：<html> 標上 data-home-still，home.css 才放靜態圖（一般瀏覽器不下載那張圖） */
export function showStill() {
  document.documentElement.dataset.homeStill = "";
}

export const home = defineLiteUnit({
  name: "home",
  scene: { url: HOME_SCENE, size: HOME_SCENE_SIZE },
  // 排版用的高是 100svh、畫布是 100lvh（scene.js 的 H 與 CH）：還沒排版就先用視窗大小，排好版後 stage.ts 會重送
  view: () => { const { width, height } = screenSize(); return { width, height, canvasHeight: height, dpr: devicePixelRatio || 1 }; },
  fixedQuality: true,
  // __keepScene：沒有顯示卡的自動化測試用，再慢也不收掉 3D
  init: () => ({ keep: "__keepScene" in window, theme: savedTheme(), rest: { url: new URL(HOME_REST, location.href).href, size: HOME_REST_SIZE }, field: new URL(HOME_FIELD, location.href).href }),
  onFail: showStill,
});
/** 這次造訪已經確定跑不動（showStill）：回到首頁或滑過 logo 都不再開引擎、不再下載場景 */
const { start } = home;
home.start = (...args) => (document.documentElement.dataset.homeStill === undefined ? start(...args) : null);
