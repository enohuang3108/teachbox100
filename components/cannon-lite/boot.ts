// 啟動自己的引擎。worker 一開就自己下載場景檔、解析；畫布出現在頁面上時再交給它（MutationObserver 等）。
// 直接開網址：public/launcher/cannon-boot.*.js（scripts/launcher/build-worker.mjs 打包）以 <script async fetchpriority="high">
// 放進 <head>，不用等 CSS、也不用等 React。站內換頁回來或那支 script 已經跑過：由 LiteScene 呼叫同一個 startEngine。

export const LITE_CANVAS_ID = "cannon-lite-canvas";

export interface LiteState {
  worker: Worker;
  canvas: HTMLCanvasElement | null;
  drawn: boolean;
  /** worker 拿不到 WebGL2 或遊戲邏輯出錯：React 那邊改成沒有場景（開砲當下就算打到） */
  failed: boolean;
  marks: Record<string, number> | null;
}

type LiteWindow = Window & { __cannonLite?: LiteState };

/** worker：網址（直接開網址時，有快取）或程式碼字串（站內換頁時跟著頁面的 JS 來，不用再等一個請求） */
/** canvas：預熱時自己做一個還沒放進頁面的畫布先交出去（worker 先編 shader、畫好第一格），頁面渲染時 LiteCanvas 直接把它放進去 */
export function startEngine(worker: { url: string } | { source: string }, sceneUrl: string, own?: HTMLCanvasElement): LiteState | null {
  const w = window as LiteWindow;
  if (w.__cannonLite) return w.__cannonLite;
  if (!window.Worker || !("transferControlToOffscreen" in HTMLCanvasElement.prototype)) return null;
  performance.mark("lite:worker");
  const engine = new Worker("url" in worker ? worker.url : URL.createObjectURL(new Blob([worker.source], { type: "text/javascript" })));
  const state: LiteState = { worker: engine, canvas: null, drawn: false, failed: false, marks: null };
  engine.addEventListener("message", (e) => {
    if (e.data.type === "fail") {
      state.failed = true;
      console.warn("城堡戰（自己的引擎）沒有啟動", e.data.error ?? "");
      state.canvas?.setAttribute("data-drawn", ""); // 筆刷、到齊的判斷不要一直等
      return;
    }
    if (e.data.type !== "drawn") return;
    state.drawn = true;
    state.marks = e.data.marks;
    // 筆刷（.wipe）看到同一層有 data-drawn 就收，純 CSS，不用等 React
    state.canvas?.setAttribute("data-drawn", "");
  });
  engine.postMessage({
    type: "init",
    sceneUrl: new URL(sceneUrl, location.href).href,
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    slow: Number(new URLSearchParams(location.search).get("slow")) || 1,
  });

  const give = (canvas: HTMLCanvasElement) => {
    canvas.setAttribute("data-boot", "");
    // 還沒排版也算得出來：畫布鋪滿寬、高是 svh（至少 32rem）；設定頁的鏡頭框扣掉頂列、設定卡、下緣（跟 CannonStage 的 frame 一樣）
    const width = innerWidth, height = Math.max(innerHeight, 512);
    const desktop = width >= 768;
    const setupW = Math.min(560, Math.max(352, width * 0.42));
    const insets = desktop ? { top: 80, right: setupW + 12, bottom: 176, left: 0 } : { top: 0, right: 0, bottom: 0, left: 0 };
    const off = canvas.transferControlToOffscreen();
    state.canvas = canvas;
    engine.postMessage({ type: "canvas", canvas: off, width, height, dpr: devicePixelRatio || 1, insets }, [off]);
  };
  const attach = () => {
    const canvas = document.getElementById(LITE_CANVAS_ID) as HTMLCanvasElement | null;
    if (canvas && !canvas.hasAttribute("data-boot")) give(canvas);
    return !!canvas;
  };
  if (own) give(own);
  else if (!attach()) {
    const watch = new MutationObserver(() => attach() && watch.disconnect());
    watch.observe(document.documentElement, { childList: true, subtree: true });
  }
  w.__cannonLite = state;
  return state;
}
