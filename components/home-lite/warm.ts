// 預熱：滑到（或聚焦、觸碰）首頁（自己引擎）的連結就先開 worker 下載場景檔，並先做一個還沒放進頁面的畫布交給它，
// worker 先畫好開場。站內換頁時要等 React 把新頁面掛上才有畫布，先做好就不用等；新頁面渲染時 HomeLiteCanvas 直接放進去。
// 15 秒內沒點進來就收掉，不佔記憶體。
import { HOME_CANVAS_ID, startHome } from "./boot";
import { WORKER_URL } from "./generated/boot";
import { HOME_REST, HOME_REST_SIZE, HOME_SCENE, HOME_SCENE_SIZE } from "./generated/scene";

export const HOME_LITE_PATH = "/home-lite";

export function warmHomeOnIntent() {
  const warm = (e: Event) => {
    const link = (e.target as Element | null)?.closest?.<HTMLAnchorElement>(`a[href^="${HOME_LITE_PATH}"]`);
    if (!link || location.pathname === HOME_LITE_PATH) return;
    const canvas = document.createElement("canvas");
    canvas.id = HOME_CANVAS_ID;
    const state = startHome({ url: WORKER_URL }, { url: HOME_SCENE, size: HOME_SCENE_SIZE, rest: { url: HOME_REST, size: HOME_REST_SIZE } }, canvas, new URL(link.href).search);
    if (!state) return;
    clearTimeout(idle);
    idle = setTimeout(() => {
      const w = window as Window & { __homeLite?: typeof state };
      if (location.pathname === HOME_LITE_PATH || w.__homeLite !== state || state.canvas?.isConnected) return;
      state.worker.postMessage({ type: "dispose" });
      delete w.__homeLite;
    }, 15000);
  };
  let idle: ReturnType<typeof setTimeout> | undefined;
  const options = { capture: true, passive: true };
  for (const type of ["pointerover", "focusin", "touchstart"]) document.addEventListener(type, warm, options);
  return () => { for (const type of ["pointerover", "focusin", "touchstart"]) document.removeEventListener(type, warm, options); };
}
