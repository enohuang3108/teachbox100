// 3D 停住就送一筆到 Sentry（feature:3d-engine），用來找「載入到一半不動、重新整理才好」的原因。只回報，不重開引擎。
// 只在頁面這一側跑：不要從 shell.ts、lite-unit.ts import，那兩個會打進 HTML 裡的啟動程式。
import * as Sentry from "@sentry/nextjs";
import type { EngineState } from "./shell";
import { createStallWatch, isQuickReload, type Leaving } from "./stall-watch";

const KEY = "3d-leaving";
type Facts = Record<string, string | number | boolean | null>;

/** 引擎是滑過哪個連結時預熱的：抽籤六頁共用一個引擎，可能先載了別台 */
const warmed = new WeakMap<EngineState, string>();
export const noteWarm = (state: EngineState | null, path: string) => { if (state) warmed.set(state, path); };

const pathOnly = (url: unknown) => { try { return new URL(String(url), location.origin).pathname; } catch { return ""; } };
/** 分享連結的 # 後面是名單、按鈕的說明有隊名：操作紀錄只留換頁的路徑，網址只留路徑 */
const scrub = (event: Sentry.Event): Sentry.Event => ({
  ...event,
  request: event.request && { ...event.request, url: location.origin + location.pathname, query_string: undefined, headers: { "User-Agent": navigator.userAgent } },
  breadcrumbs: event.breadcrumbs?.filter((b) => b.category === "navigation").map((b) => ({ ...b, data: { from: pathOnly(b.data?.from), to: pathOnly(b.data?.to) } })),
});

function send(phase: string, unit: string, level: "warning" | "info", facts: Facts) {
  Sentry.withScope((scope) => {
    scope.addEventProcessor(scrub);
    Sentry.captureMessage(`3D engine ${phase}`, { level, tags: { feature: "3d-engine", phase, unit }, fingerprint: ["3d-engine", phase], extra: facts });
  });
}

let reloadChecked = false;
/** 這次是重新整理來的，而且上次進來沒多久：把上次離開時的狀況送出去 */
function checkReload(unit: string) {
  if (reloadChecked) return;
  reloadChecked = true;
  try {
    const saved = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (!saved || nav?.type !== "reload") return;
    const left = JSON.parse(saved) as Leaving & Facts;
    if (isQuickReload(left, Date.now(), location.pathname)) send("quick-reload", unit, "info", left);
  } catch { /* 瀏覽器不給存就沒有這個線索 */ }
}

/** 盯著這個引擎，直到回傳的函式被呼叫 */
export function watchStall(state: EngineState, unit: string) {
  checkReload(unit);
  const began = performance.now(), watch = createStallWatch(began, state.drawn);
  let live = 0, frames = 0, hides = 0;
  const facts = (): Facts => ({
    path: location.pathname,
    warmedFor: warmed.get(state) ?? null,
    age: Math.round(performance.now() - began),
    quiet: Math.round(watch.quiet(performance.now())),
    drawn: state.drawn,
    sceneComplete: state.complete !== null,
    // 場景放上了幾份、最後一秒畫了幾格
    live, frames,
    hides,
    canvasConnected: !!state.canvas?.isConnected,
  });
  const onMessage = ({ data }: MessageEvent) => {
    if (data.type === "fail") return stop(); // 起不來有自己的退路，不是停住
    if (data.type !== "stats" && data.type !== "drawn") return;
    if (data.type === "stats") { live = data.live; frames = data.frames; }
    const gone = watch.beat(performance.now());
    if (gone !== null) send("resumed", unit, "info", { ...facts(), stoppedFor: Math.round(gone) });
  };
  // 手機的設定頁把舞台藏起來，瀏覽器可能不讓看不到的畫布繼續畫
  const awake = () => document.visibilityState === "visible" && !(state.canvas && state.canvas.clientWidth < 2);
  const timer = setInterval(() => {
    const kind = watch.check(performance.now(), awake());
    if (kind) send(kind, unit, "warning", facts());
  }, 1000);
  const onVisibility = () => { if (document.hidden) hides++; };
  const onLeave = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ ...facts(), at: Date.now() })); } catch { /* 同上 */ } };
  state.worker.addEventListener("message", onMessage);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onLeave);
  function stop() {
    clearInterval(timer);
    state.worker.removeEventListener("message", onMessage);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", onLeave);
  }
  return stop;
}
