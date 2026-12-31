// 大富翁格子的字與圖太慢才出來，就送一筆到 Sentry（feature:3d-engine、phase:slow），附上時間花在哪一段。
import { enteredAt } from "@/lib/entered";
import type { EngineState } from "./shell";
import { send } from "./stall-report";

const SLOW_MS = 5_000;
/** 等這麼久還沒好就先送 */
const GIVE_UP_MS = 30_000;

/** 接上引擎時叫；字與圖都畫上了叫 done，離開頁面叫 stop */
export function watchSlow(state: EngineState, unit: string) {
  const start = enteredAt, mounted = performance.now();
  // 切到別的分頁時瀏覽器本來就不畫，不算慢
  let over = document.hidden;
  const onHide = () => { over ||= document.hidden; };
  const report = (ready?: { text: number; pictures: number }) => {
    const now = performance.now(), at = (mark?: number) => (mark ? Math.round(mark - performance.timeOrigin - start) : null);
    const quit = over || now - start < SLOW_MS;
    stop();
    if (quit) return;
    send("slow", unit, "warning", {
      finished: !!ready,
      took: Math.round(now - start),
      direct: start === 0,
      // 以下都是從按下去起算的毫秒
      mounted: Math.round(mounted - start), canvas: at(state.marks?.canvas), firstFrame: at(state.marks?.drawn), scene: at(state.complete ?? undefined),
      text: at(ready?.text), pictures: at(ready?.pictures),
      serviceWorker: !!navigator.serviceWorker?.controller,
      cores: navigator.hardwareConcurrency ?? null,
    });
  };
  const timer = setTimeout(() => report(), Math.max(0, GIVE_UP_MS - (mounted - start)));
  document.addEventListener("visibilitychange", onHide);
  function stop() {
    over = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onHide);
  }
  return { done: report, stop: () => report() };
}
