// 自己引擎的主執行緒外殼：每個單元共用。開 worker、先把場景檔抓進快取、畫布出現就交出去、滑到連結就預熱。
// 直接開網址：啟動程式與引擎程式都寫在 HTML 裡（lib/gl/InlineBoot.tsx），不等 CSS、不等 React；站內換頁時由單元的畫布元件呼叫同一個 startEngine。

import { startLevel } from "@/lib/three-quality";
import { canvasPixels, FIRST_FRAME } from "./first-frame";

export interface EngineState {
  worker: Worker;
  canvas: HTMLCanvasElement | null;
  /** 第一格畫好了 */
  drawn: boolean;
  /** 拿不到 WebGL2、顯示卡中途收走或引擎出錯 */
  failed: boolean;
  /** worker 的時間點（performance.timeOrigin 起算的絕對時間），量測用 */
  marks: Record<string, number> | null;
  /** 場景都畫上了（量測用） */
  complete: number | null;
  /** 頁面自己帶的引擎程式：預熱時引擎檔沒抓到就改用它 */
  spare?: string;
  /** 引擎檔沒抓到，小 worker 還在等程式 */
  waiting?: boolean;
}

export interface EngineOptions {
  /** window.__engines 的鍵，也是 performance.mark 的前綴 */
  key: string;
  canvasId: string;
  /** 網址（直接開網址時，有快取）或程式碼字串（站內換頁時跟著頁面的 JS 來，不用再等一個請求） */
  worker: { url: string } | { source: string };
  /** 第一個場景檔：一開始就抓進快取，worker 開好再自己讀。沒有場景檔的單元（形狀都在 worker 裡做）不給 */
  scene?: string;
  /** 交畫布時一起送的版面（畫面大小、留白…），各單元自己算；canvasHeight：畫布比排版用的高還高時（首頁） */
  view: () => View;
  /** 畫布像素密度的上限 */
  cap: number;
  /** 記憶體小的裝置照樣用原本的像素密度（首頁） */
  fixedQuality?: boolean;
  /** init 訊息多帶的欄位（其餘場景檔、單元設定…） */
  init?: Record<string, unknown>;
  /** 預熱：自己做一個還沒放進頁面的畫布先交出去（worker 先畫好），頁面渲染時單元的畫布元件直接放進去 */
  own?: HTMLCanvasElement;
  /** 測試用 ?slow=N 從哪裡讀（預熱時是連結的網址） */
  slowFrom?: string;
  /** 起不來（不支援、worker 回報失敗）：例如換成靜態圖 */
  onFail?: (state: EngineState | null) => void;
}

export type View = { width: number; height: number; dpr: number; canvasHeight?: number; [k: string]: unknown };

type EngineWindow = Window & { __engines?: Record<string, EngineState> };

export function engineOf(key: string) {
  return (window as EngineWindow).__engines?.[key];
}

/** 小 worker 在等程式、頁面也帶了程式來，就遞給它；畫布與收過的訊息都還在它手上 */
function feed(state: EngineState) {
  if (!state.waiting || !state.spare) return;
  state.waiting = false;
  state.worker.postMessage({ type: "code", url: URL.createObjectURL(new Blob([state.spare], { type: "text/javascript" })) });
}

/** 開這個單元的引擎；已經開了就回傳同一個（重複呼叫不會重開） */
export function startEngine(o: EngineOptions): EngineState | null {
  const w = window as EngineWindow;
  const engines = (w.__engines ??= {});
  const opened = engines[o.key];
  if (opened) {
    if ("source" in o.worker) { opened.spare = o.worker.source; feed(opened); }
    return opened;
  }
  if (!window.Worker || !("transferControlToOffscreen" in HTMLCanvasElement.prototype) || typeof DecompressionStream === "undefined") {
    o.onFail?.(null);
    return null;
  }
  performance.mark(`${o.key}:boot`);
  const url = o.scene && new URL(o.scene, location.href).href;
  // 只是提早把檔案抓進瀏覽器快取：worker 還在下載自己的程式時資料已經在路上，worker 開好再自己讀同一個網址（網址帶 hash、永久快取）。
  // 不要把串流轉交給 worker：每一段資料都要經過主執行緒，React hydrate 那段長任務會把它卡住 0.4 秒
  if (url) fetch(url, { priority: "high" } as RequestInit).then((res) => res.arrayBuffer()).catch(() => null);
  const open = (source: string) => new Worker(URL.createObjectURL(new Blob([source], { type: "text/javascript" })));
  let engine: Worker;
  if ("url" in o.worker) {
    const code = new URL(o.worker.url, location.href).href;
    if (!code.startsWith("blob:")) fetch(code, { priority: "high" } as RequestInit).then((res) => res.arrayBuffer()).catch(() => null); // 一樣先抓進快取
    engine = open(FIRST_FRAME);
    engine.postMessage({ type: "code", url: code });
  } else engine = open(o.worker.source);
  const state: EngineState = { worker: engine, canvas: null, drawn: false, failed: false, marks: null, complete: null };
  engine.addEventListener("message", (e) => {
    const type = e.data.type;
    // 引擎檔沒抓到（網路斷一下、改版後舊檔不在了）：點進頁面時會帶程式來，可能已經來了，也可能還沒
    if (type === "no-code") {
      console.warn(`${o.key}（自己的引擎）沒有啟動`, e.data.error, "改用頁面自己帶的程式");
      state.waiting = true;
      return feed(state);
    }
    if (type === "cleared" || type === "fail") showPage();
    // 預熱失敗而且還沒點進來：丟掉，進頁面時用頁面自己帶的程式重開。留著的話整頁沒有 3D
    if (type === "fail" && o.own && !o.own.isConnected) {
      console.warn(`${o.key}（自己的引擎）沒有啟動`, e.data.error ?? "", "進頁面時重開");
      engine.terminate();
      if (engines[o.key] === state) delete engines[o.key];
      return;
    }
    if (type === "fail") {
      state.failed = true;
      console.warn(`${o.key}（自己的引擎）沒有啟動`, e.data.error ?? "");
      state.canvas?.setAttribute("data-drawn", ""); // 到齊的判斷不要一直等
      o.onFail?.(state);
    } else if (type === "drawn") {
      state.drawn = true;
      state.marks = e.data.marks;
      state.canvas?.setAttribute("data-drawn", "");
    } else if (type === "complete") state.complete = e.data.marks?.complete ?? null;
  });
  const slow = Number(new URLSearchParams(o.slowFrom ?? location.search).get("slow")) || 1;
  const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const init = { type: "init", url, slow, cap: o.cap, warm: !!o.own, reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches, deviceMemory, ...o.init };
  engine.postMessage(init);

  const give = (canvas: HTMLCanvasElement) => {
    canvas.id ||= o.canvasId;
    canvas.setAttribute("data-boot", "");
    const off = canvas.transferControlToOffscreen();
    state.canvas = canvas;
    const view = o.view();
    const pixels = canvasPixels({ ...view, height: view.canvasHeight ?? view.height }, o.cap, o.fixedQuality ? 0 : startLevel(deviceMemory));
    engine.postMessage({ type: "canvas", canvas: off, pixels, ...view }, [off]);
  };
  const attach = () => {
    const canvas = document.getElementById(o.canvasId) as HTMLCanvasElement | null;
    if (canvas && !canvas.hasAttribute("data-boot")) give(canvas);
    return !!canvas;
  };
  if (o.own) give(o.own);
  else if (!attach()) {
    const watch = new MutationObserver(() => attach() && watch.disconnect());
    watch.observe(document.documentElement, { childList: true, subtree: true });
  }
  engines[o.key] = state;
  return state;
}

/** 直接開網址：HTML 裡的啟動程式呼叫（lib/gl/InlineBoot.tsx），引擎程式就在它前面那段 script 裡 */
export function bootEngine(unit: { key: string; start(worker: { url: string }): unknown }) {
  const source = document.getElementById(`${unit.key}-worker-src`)?.textContent;
  // 給網址、不給字串：會先開清第一格的小 worker（first-frame.ts），引擎程式再接手。
  // 直接用引擎程式開的話，讀場景、做形狀會排在清那一格前面，畫布就趕不上 React 的長任務（領地戰、全線通車晚 0.3 秒）
  if (!source) return;
  holdPage();
  if (!unit.start({ url: URL.createObjectURL(new Blob([source], { type: "text/javascript" })) })) showPage();
}

/**
 * 直接開網址時，頁面內容先收著（styles/globals.css 的 data-engine-hold），等小 worker 拿到畫布再排版。
 * 為什麼：開 worker 與在 worker 裡拿 WebGL2 都要主執行緒空一下（白板條件共約 40 毫秒）；第一次排版搶先的話，兩件事要多等 0.1 秒以上。
 * 首頁 3D 0.36 → 0.29 秒，文字晚 0.02 秒。最多收 80 毫秒；畫面已經出現過就不收，才不會閃一下
 */
function holdPage() {
  const early = document.documentElement.dataset.engineHold; // InlineBoot 最前面那段已經先收了：接手，不然它的計時器會提早放開
  if (early) clearTimeout(Number(early));
  else if (performance.getEntriesByType("paint").length) return;
  document.documentElement.dataset.engineHold = "";
  setTimeout(showPage, 80);
}
function showPage() {
  delete document.documentElement.dataset.engineHold;
}

/** 收掉這個單元的引擎（離開頁面時）。畫布還在頁面上（dev 的 StrictMode 拆了馬上重掛）就不收 */
export function stopEngine(key: string, state: EngineState) {
  const engines = (window as EngineWindow).__engines;
  if (!engines || engines[key] !== state || state.canvas?.isConnected) return;
  state.worker.postMessage({ type: "dispose" });
  delete engines[key];
}

/** 預熱過、還沒放進頁面的畫布：單元的畫布元件第一次渲染時直接放進去（hydrate 時一定沒有，兩邊一致） */
export function warmCanvas(key: string) {
  if (typeof window === "undefined") return null;
  const state = engineOf(key);
  return state?.canvas && !state.canvas.isConnected ? state.canvas : null;
}

/**
 * 預熱：滑到（或聚焦、觸碰）這個單元的連結就先開 worker 下載場景檔，並先做一個還沒放進頁面的畫布交出去，
 * worker 先編 shader、畫好第一格。站內換頁時主執行緒忙著渲染新頁面，那時才開要多等約 0.3 秒。15 秒內沒點進來就收掉。
 * 所有單元共用同一組監聽器（照連結的路徑查表），單元再多也只有三個。回傳的函式把這個單元拿掉。
 */
type Warm = { key: string; start: (canvas: HTMLCanvasElement, search: string) => EngineState | null; canvasClass: string };
const warmTable = new Map<string, Warm>();
const idle = new Map<string, ReturnType<typeof setTimeout>>();
const WARM_EVENTS = ["pointerover", "focusin", "touchstart"] as const;
const warmOptions = { capture: true, passive: true };
function warm(e: Event) {
  const link = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
  if (!link) return;
  const href = new URL(link.href, location.href);
  const entry = warmTable.get(href.pathname); // 路徑要完全一樣：/draw 不能預熱到 /draw/wheel 的鏡頭
  if (!entry || location.pathname === href.pathname || engineOf(entry.key)) return;
  const canvas = document.createElement("canvas");
  canvas.className = entry.canvasClass;
  const state = entry.start(canvas, href.search);
  if (!state) return;
  const path = href.pathname;
  clearTimeout(idle.get(path));
  idle.set(path, setTimeout(() => location.pathname === path || stopEngine(entry.key, state), 15000));
}
export function warmOnIntent(path: string, key: string, start: Warm["start"], canvasClass = "") {
  if (!warmTable.size) for (const type of WARM_EVENTS) document.addEventListener(type, warm, warmOptions);
  warmTable.set(path, { key, start, canvasClass });
  return () => {
    warmTable.delete(path);
    if (!warmTable.size) for (const type of WARM_EVENTS) document.removeEventListener(type, warm, warmOptions);
  };
}
