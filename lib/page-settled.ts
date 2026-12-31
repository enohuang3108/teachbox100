/**
 * 「這一頁自己要用的東西都到齊了」。統計、離線檔案這些老師看不到的下載都排在它後面。
 * 首頁由 HomeLiteCanvas 在整座世界到齊（或確定不跑 3D）時呼叫 settle；有 3D 的單元頁在畫出第一格時（lib/reveal-stage.ts，自己引擎的是 use-lite-engine.ts）呼叫；
 * 其他頁打開就呼叫，見 ServiceWorker.tsx。
 */
export let settle = () => {};
export const pageSettled = new Promise<void>((resolve) => {
  settle = resolve;
});

/** 有 3D 場景的頁：等第一格畫出來才算到齊，背景下載才不會跟 3D 的程式搶白板的頻寬 */
const SCENE_PATHS = ["/quiz/", "/rail-rush", "/monopoly", "/ultimate-password", "/draw", "/clock/", "/coin/", "/multiplication", "/noise"];
export const hasScene = (pathname: string) => SCENE_PATHS.some((path) => pathname.startsWith(path));
/** 3D 一直沒畫出來（很慢、壞掉）也不能讓背景下載永遠等下去 */
export const SCENE_SETTLE_MAX_MS = 5000;
