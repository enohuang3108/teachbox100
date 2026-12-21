// 圈叉搶答自己引擎的啟動：用 lib/gl/shell.ts 的共用外殼。public/launcher/morris-boot.*.js 以 <script async fetchpriority="high">
// 放進 <head>，不等 CSS、不等 React 就開 worker 下載場景檔；站內換頁進來由 MorrisLite 呼叫同一個 startEngine。
import { startEngine as start, type EngineState } from "@/lib/gl/shell";

export const MORRIS_KEY = "morris";
export const MORRIS_CANVAS_ID = "morris-lite-canvas";

/** 還沒排版也算得出來：畫布鋪滿寬、高是 svh（至少 32rem）；設定頁的鏡頭框扣掉頂列、設定卡、下緣（跟 MorrisStage 的 frame 一樣） */
function view() {
  const width = innerWidth, height = Math.max(innerHeight, 512), desktop = width >= 768;
  const setupW = Math.min(560, Math.max(352, width * 0.42));
  const insets = desktop ? { top: 80, right: setupW + 12, bottom: 176, left: 0 } : { top: 0, right: 0, bottom: 0, left: 0 };
  return { width, height, dpr: devicePixelRatio || 1, insets };
}

export function startEngine(worker: { url: string } | { source: string }, scene: { url: string; size: number }, own?: HTMLCanvasElement, slowFrom?: string): EngineState | null {
  return start({ key: MORRIS_KEY, canvasId: MORRIS_CANVAS_ID, worker, scene: scene.url, init: { size: scene.size }, view, own, slowFrom });
}
