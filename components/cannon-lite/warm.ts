// 預熱：滑到（或聚焦、觸碰）城堡戰（自己引擎）的連結就先開 worker 下載場景檔，並先做一個還沒放進頁面的畫布交給它，
// worker 先編好 shader、畫好第一格。站內換頁時主執行緒忙著渲染新頁面，那時才開 worker、建 WebGL 要多等約 0.4 秒；
// 先做好，新頁面渲染時 LiteCanvas 直接把這個畫布放進去。
// 15 秒內沒點進來就收掉，不佔記憶體。
import { LITE_CANVAS_ID, startEngine } from "./boot";
import { WORKER_URL } from "./generated/boot";
import { CANNON_SCENE } from "./generated/scene";

export const LITE_PATH = "/quiz/cannon-lite";

export function warmOnIntent() {
  const warm = (e: Event) => {
    const link = (e.target as Element | null)?.closest?.(`a[href^="${LITE_PATH}"]`);
    if (!link || location.pathname === LITE_PATH) return;
    const canvas = document.createElement("canvas");
    canvas.id = LITE_CANVAS_ID;
    canvas.className = "size-full";
    const state = startEngine({ url: WORKER_URL }, CANNON_SCENE, canvas);
    if (!state) return;
    clearTimeout(idle);
    idle = setTimeout(() => {
      const w = window as Window & { __cannonLite?: typeof state };
      if (location.pathname === LITE_PATH || w.__cannonLite !== state || state.canvas?.isConnected) return;
      state.worker.postMessage({ type: "dispose" });
      delete w.__cannonLite;
    }, 15000);
  };
  let idle: ReturnType<typeof setTimeout> | undefined;
  const options = { capture: true, passive: true };
  for (const type of ["pointerover", "focusin", "touchstart"]) document.addEventListener(type, warm, options);
  return () => { for (const type of ["pointerover", "focusin", "touchstart"]) document.removeEventListener(type, warm, options); };
}
