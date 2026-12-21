// 自己引擎的主執行緒外殼：每個單元共用。開 worker、先發場景檔的請求（串流轉交給 worker）、畫布出現就交出去、滑到連結就預熱。
// 直接開網址：單元的啟動程式（public/launcher/<單元>-boot.*.js，scripts/launcher/build-worker.mjs 打包）以
// <script async fetchpriority="high"> 放進 <head>，不等 CSS、不等 React；站內換頁時由單元的畫布元件呼叫同一個 startEngine。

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
}

export interface EngineOptions {
  /** window.__engines 的鍵，也是 performance.mark 的前綴 */
  key: string;
  canvasId: string;
  /** 網址（直接開網址時，有快取）或程式碼字串（站內換頁時跟著頁面的 JS 來，不用再等一個請求） */
  worker: { url: string } | { source: string };
  /** 第一個場景檔：一開始就發請求，串流轉交給 worker（worker 還在下載自己的程式時資料已經在路上） */
  scene: string;
  /** 交畫布時一起送的版面（畫面大小、留白…），各單元自己算 */
  view: () => Record<string, unknown>;
  /** init 訊息多帶的欄位（其餘場景檔、單元設定…） */
  init?: Record<string, unknown>;
  /** 預熱：自己做一個還沒放進頁面的畫布先交出去（worker 先畫好），頁面渲染時單元的畫布元件直接放進去 */
  own?: HTMLCanvasElement;
  /** 測試用 ?slow=N 從哪裡讀（預熱時是連結的網址） */
  slowFrom?: string;
  /** 起不來（不支援、worker 回報失敗）：例如換成靜態圖 */
  onFail?: (state: EngineState | null) => void;
}

type EngineWindow = Window & { __engines?: Record<string, EngineState> };

export function engineOf(key: string) {
  return (window as EngineWindow).__engines?.[key];
}

/** 開這個單元的引擎；已經開了就回傳同一個（重複呼叫不會重開） */
export function startEngine(o: EngineOptions): EngineState | null {
  const w = window as EngineWindow;
  const engines = (w.__engines ??= {});
  if (engines[o.key]) return engines[o.key];
  if (!window.Worker || !("transferControlToOffscreen" in HTMLCanvasElement.prototype) || typeof DecompressionStream === "undefined") {
    o.onFail?.(null);
    return null;
  }
  performance.mark(`${o.key}:boot`);
  const url = new URL(o.scene, location.href).href;
  const download = fetch(url, { priority: "high" } as RequestInit).catch(() => null);
  const engine = new Worker("url" in o.worker ? o.worker.url : URL.createObjectURL(new Blob([o.worker.source], { type: "text/javascript" })));
  const state: EngineState = { worker: engine, canvas: null, drawn: false, failed: false, marks: null, complete: null };
  engine.addEventListener("message", (e) => {
    const type = e.data.type;
    if (type === "fail") {
      state.failed = true;
      console.warn(`${o.key}（自己的引擎）沒有啟動`, e.data.error ?? "");
      state.canvas?.setAttribute("data-drawn", ""); // 筆刷、到齊的判斷不要一直等
      o.onFail?.(state);
    } else if (type === "drawn") {
      state.drawn = true;
      state.marks = e.data.marks;
      // 筆刷（.wipe）看到同一層有 data-drawn 就收，純 CSS，不用等 React
      state.canvas?.setAttribute("data-drawn", "");
    } else if (type === "complete") state.complete = e.data.marks?.complete ?? null;
  });
  const slow = Number(new URLSearchParams(o.slowFrom ?? location.search).get("slow")) || 1;
  const init = { type: "init", url, slow, reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches, deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory, ...o.init };
  void download.then((res) => {
    // 串流可以轉交給 worker；不行就讓 worker 自己再抓一次（有快取）
    const body = res?.ok ? res.body : null;
    try {
      if (body) return engine.postMessage({ ...init, body }, [body as unknown as Transferable]);
    } catch {
      /* 不能轉交串流的瀏覽器 */
    }
    engine.postMessage(init);
  });

  const give = (canvas: HTMLCanvasElement) => {
    canvas.id ||= o.canvasId;
    canvas.setAttribute("data-boot", "");
    const off = canvas.transferControlToOffscreen();
    state.canvas = canvas;
    engine.postMessage({ type: "canvas", canvas: off, ...o.view() }, [off]);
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
  const entry = warmTable.get(href.pathname); // 路徑要完全一樣：/quiz/cannon 不能預熱到 /quiz/cannon-lite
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
