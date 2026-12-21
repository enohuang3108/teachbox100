// 首頁自己引擎的啟動程式：public/launcher/home-boot.*.js 以 <script async fetchpriority="high"> 放進 <head>，
// 不等 CSS、不等 React。一跑就開始下載場景檔（把串流交給 worker，worker 還在下載自己的程式時資料已經在路上），
// 畫布出現在頁面上就交給 worker（MutationObserver 等）。站內換頁進來時由 HomeLiteCanvas 呼叫同一個 startHome。

export const HOME_CANVAS_ID = "home-lite-canvas";

export interface HomeLiteState {
  worker: Worker;
  canvas: HTMLCanvasElement | null;
  drawn: boolean;
  failed: boolean;
  marks: Record<string, number> | null;
  /** 場景檔每一份都畫上了（量測用，performance.timeOrigin 起算的絕對時間） */
  complete: number | null;
}
type HomeWindow = Window & { __homeLite?: HomeLiteState };

/** 3D 起不來：<html> 標上 data-home-still，home.css 才放開場的靜態圖（一般瀏覽器不下載那張圖） */
export function showStill() {
  document.documentElement.dataset.homeStill = "";
}

/** 排版用的高是 100svh、畫布是 100lvh（scene.js 的 H 與 CH）：還沒排版就先用視窗大小 */
export function viewOf() {
  return { width: innerWidth, height: innerHeight, canvasHeight: innerHeight, dpr: devicePixelRatio || 1 };
}

/** own：預熱時自己做一個還沒放進頁面的畫布先交出去（worker 先畫好），頁面渲染時 HomeLiteCanvas 直接把它放進去。slow 是測試用（見 worker） */
export function startHome(worker: { url: string } | { source: string }, scene: { url: string; size: number; rest: { url: string; size: number } }, own?: HTMLCanvasElement, slowFrom: string = location.search): HomeLiteState | null {
  const w = window as HomeWindow;
  if (w.__homeLite) return w.__homeLite;
  if (!window.Worker || !("transferControlToOffscreen" in HTMLCanvasElement.prototype) || typeof DecompressionStream === "undefined") {
    showStill();
    return null;
  }
  performance.mark("home:boot");
  const url = new URL(scene.url, location.href).href;
  // 先發請求再開 worker：worker 的程式還在路上時，場景檔已經在下載
  const download = fetch(url, { priority: "high" } as RequestInit).catch(() => null);
  const engine = new Worker("url" in worker ? worker.url : URL.createObjectURL(new Blob([worker.source], { type: "text/javascript" })));
  const state: HomeLiteState = { worker: engine, canvas: null, drawn: false, failed: false, marks: null, complete: null };
  engine.addEventListener("message", (e) => {
    if (e.data.type === "fail") {
      state.failed = true;
      if (!state.drawn || e.data.error === "webglcontextlost") showStill();
      console.warn("首頁（自己的引擎）沒有啟動", e.data.error ?? "");
      return;
    }
    if (e.data.type === "complete") state.complete = e.data.marks.complete;
    if (e.data.type === "drawn") {
      state.drawn = true;
      state.marks = e.data.marks;
      state.canvas?.setAttribute("data-drawn", "");
    }
  });
  const slow = Number(new URLSearchParams(slowFrom).get("slow")) || 1;
  const base = { url, size: scene.size, slow, rest: { url: new URL(scene.rest.url, location.href).href, size: scene.rest.size }, reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches };
  void download.then((res) => {
    // 串流可以轉交給 worker（Chrome、Firefox、Safari 都行）；不行就讓 worker 自己再抓一次（有快取）
    const body = res?.ok ? res.body : null;
    try {
      if (body) return engine.postMessage({ type: "init", ...base, body }, [body as unknown as Transferable]);
    } catch {
      /* 不能轉交串流的瀏覽器 */
    }
    engine.postMessage({ type: "init", ...base });
  });

  const give = (canvas: HTMLCanvasElement) => {
    canvas.setAttribute("data-boot", "");
    const off = canvas.transferControlToOffscreen();
    state.canvas = canvas;
    engine.postMessage({ type: "canvas", canvas: off, ...viewOf() }, [off]);
  };
  const attach = () => {
    const canvas = document.getElementById(HOME_CANVAS_ID) as HTMLCanvasElement | null;
    if (canvas && !canvas.hasAttribute("data-boot")) give(canvas);
    return !!canvas;
  };
  if (own) give(own);
  else if (!attach()) {
    const watch = new MutationObserver(() => attach() && watch.disconnect());
    watch.observe(document.documentElement, { childList: true, subtree: true });
  }
  addEventListener("resize", () => engine.postMessage({ type: "resize", ...viewOf() }));
  w.__homeLite = state;
  return state;
}
