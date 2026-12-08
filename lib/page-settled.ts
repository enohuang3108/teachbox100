/**
 * 「這一頁自己要用的東西都到齊了」。統計、離線檔案這些老師看不到的下載都排在它後面。
 * 首頁由 HomeScene 在 3D 好了（或確定不跑 3D）時呼叫 settle；其他頁打開就呼叫，見 ServiceWorker.tsx。
 */
export let settle = () => {};
export const pageSettled = new Promise<void>((resolve) => {
  settle = resolve;
});
