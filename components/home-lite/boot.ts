// 首頁自己引擎的啟動：用 lib/gl/shell.ts 的共用外殼。public/launcher/home-boot.*.js 以 <script async fetchpriority="high"> 放進 <head>，
// 不等 CSS、不等 React 就開始下載開場的場景檔；站內換頁進來時由 HomeLiteCanvas 呼叫同一個 startHome。
import { startEngine, type EngineState } from "@/lib/gl/shell";

export const HOME_KEY = "home";
export const HOME_CANVAS_ID = "home-lite-canvas";

/** 3D 起不來（不支援、顯示卡不給、引擎出錯，含畫到一半顯示卡被收走）：<html> 標上 data-home-still，home.css 才放靜態圖（一般瀏覽器不下載那張圖） */
export function showStill() {
  document.documentElement.dataset.homeStill = "";
}

/** 排版用的高是 100svh、畫布是 100lvh（scene.js 的 H 與 CH）：還沒排版就先用視窗大小，排好版後 stage.ts 會重送 */
export function viewOf() {
  return { width: innerWidth, height: innerHeight, canvasHeight: innerHeight, dpr: devicePixelRatio || 1 };
}

export function startHome(
  worker: { url: string } | { source: string },
  scene: { url: string; size: number; rest: { url: string; size: number }; field: string },
  own?: HTMLCanvasElement,
  slowFrom?: string,
): EngineState | null {
  return startEngine({
    key: HOME_KEY, canvasId: HOME_CANVAS_ID, worker, scene: scene.url, view: viewOf, own, slowFrom,
    init: { size: scene.size, rest: { url: new URL(scene.rest.url, location.href).href, size: scene.rest.size }, field: new URL(scene.field, location.href).href },
    onFail: showStill,
  });
}
