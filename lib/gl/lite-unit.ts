// 一個單元的自己引擎在主執行緒這一側：啟動（開 worker、先發場景檔請求、畫布出現就交出去）。
// 這份會被打進 <head> 的啟動程式（scripts/launcher/build-worker.mjs），所以不能 import React、worker 程式碼或任何大東西。
// 單元在 components/<單元>-lite/unit.ts 呼叫 defineLiteUnit；網址與 three.js 版的對照在 lib/gl/lite-units.json。
import { screenSize } from "./early";
import units from "./lite-units.json";
import { startEngine, type EngineState, type View } from "./shell";

export type LiteName = keyof typeof units;
export type WorkerSource = { url: string } | { source: string };

export interface LiteUnitSpec {
  name: LiteName;
  /** 第一個場景檔（scripts/launcher/ 匯出的 generated/scene.ts）；形狀都在 worker 裡做的單元沒有（lite-units.json 標 "scene": false） */
  scene?: { url: string; size?: number };
  /** 交畫布時一起送的版面（畫面大小、留白…）：還沒排版也要算得出來。path 是要去的網址（預熱時 location 還在舊頁） */
  view: (path: string) => View;
  /** 畫布像素密度的上限（預設 1.75），worker 從 init 拿到同一個數字 */
  cap?: number;
  /** 記憶體小的裝置照樣用原本的像素密度 */
  fixedQuality?: boolean;
  /** init 訊息多帶的欄位；在開 worker 當下算。path 同上 */
  init?: (path: string) => Record<string, unknown>;
  /** 起不來（不支援、worker 回報失敗） */
  onFail?: (state: EngineState | null) => void;
}

export interface LiteUnit {
  name: LiteName;
  /** window.__engines 的鍵 */
  key: LiteName;
  canvasId: string;
  /** 用自己引擎的網址；好幾頁共用一個 worker 的還有別的（lite-units.json 的 also），全部在 paths */
  path: string;
  paths: string[];
  /** 開 worker；已經開了就回傳同一個。own：預熱時自己做的畫布；slowFrom：測試用 ?slow=N 從哪裡讀；path：要去的網址，不給就是現在這頁 */
  start(worker: WorkerSource, own?: HTMLCanvasElement, slowFrom?: string, path?: string): EngineState | null;
}

/** 這個單元的全部網址 */
export const pathsOf = (unit: { path: string; also?: string[] }) => [unit.path, ...(unit.also ?? [])];

export function defineLiteUnit(spec: LiteUnitSpec): LiteUnit {
  const key = spec.name, canvasId = `${key}-lite-canvas`;
  return {
    name: key, key, canvasId, path: units[key].path, paths: pathsOf(units[key]),
    start: (worker, own, slowFrom, path = location.pathname) =>
      startEngine({ key, canvasId, worker, scene: spec.scene?.url, init: { size: spec.scene?.size, ...spec.init?.(path) }, view: () => spec.view(path), cap: spec.cap ?? 1.75, fixedQuality: spec.fixedQuality, own, slowFrom, onFail: spec.onFail }),
  };
}

/** 單元頁的設定頁共用版面：畫布鋪滿寬、高是 svh（至少 32rem）；桌機的鏡頭框扣掉頂列、右邊的設定卡、下緣 */
export function setupPageView() {
  const screen = screenSize(), { width } = screen, height = Math.max(screen.height, 512), desktop = width >= 768;
  const setupW = Math.min(560, Math.max(352, width * 0.42));
  const insets = desktop ? { top: 80, right: setupW + 12, bottom: 176, left: 0 } : { top: 0, right: 0, bottom: 0, left: 0 };
  return { width, height, dpr: devicePixelRatio || 1, insets };
}
