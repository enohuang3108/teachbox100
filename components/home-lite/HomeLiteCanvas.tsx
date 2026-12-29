"use client";

import { getTheme, onThemeChange } from "@/components/home/theme";
import { ISLANDS } from "@/components/home/stage";
import { engineOf, stopEngine } from "@/lib/gl/shell";
import { LiteCanvas } from "@/lib/gl/LiteCanvas";
import { SCENE_SETTLE_MAX_MS, settle } from "@/lib/page-settled";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { BOOT_SRC, WORKER_SRC } from "./generated/worker-src";
import { connectStage } from "./stage";
import { home } from "./unit";

/** 這次造訪離開過首頁 */
let left = false;
/** 從站內別頁來的，不是直接開首頁 */
const arrived = () => left || new URL(performance.getEntriesByType("navigation")[0]?.name ?? location.href).pathname !== "/";

/** 首頁自己引擎的畫布（lib/gl/LiteCanvas.tsx），接上捲動舞台（stage.ts） */
export function HomeLiteCanvas() {
  const mount = useRef<HTMLDivElement>(null);
  const router = useRouter();
  // 換頁那一格就先藏四站的文字，接上之後照捲動的位置出現（home.css）
  useLayoutEffect(() => {
    if (arrived()) mount.current?.closest(".home")?.setAttribute("data-arriving", "");
  }, []);
  useEffect(() => {
    const root = mount.current?.closest<HTMLElement>(".home"), state = engineOf(home.key);
    // 首頁自己的東西都到齊了（或確定不跑 3D），才預載四站的單元頁、統計、完整字型與離線檔案
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      clearTimeout(tooLong);
      for (const { path } of ISLANDS) router.prefetch(path);
      settle();
    };
    const tooLong = setTimeout(done, SCENE_SETTLE_MAX_MS);
    root?.removeAttribute("data-arriving");
    if (!root || !state) { done(); return; }
    const disconnect = connectStage(root, state, arrived());
    // 3D 起不來、太慢或顯示卡被收走：版面退回靜態圖那一套（圖由 home.css 的 data-home-still 放），worker 收掉
    const giveUp = () => {
      disconnect();
      root.dataset.scene = "lite";
      state.worker.postMessage({ type: "dispose" });
      done();
    };
    const onMessage = ({ data }: MessageEvent) => { if (data.type === "rest") done(); else if (data.type === "fail") giveUp(); };
    state.worker.addEventListener("message", onMessage);
    // 這次造訪已經確定跑不動，回到首頁就不再試
    if (state.failed || document.documentElement.dataset.homeStill !== undefined) giveUp();
    state.worker.postMessage({ type: "rest?" });
    // 導覽列換配色：worker 只換顏色，不重新下載。預熱過的引擎可能是換之前開的，接上時再說一次
    const dye = () => state.worker.postMessage({ type: "theme", theme: getTheme() });
    dye();
    const off = onThemeChange(dye);
    return () => {
      off();
      clearTimeout(tooLong);
      state.worker.removeEventListener("message", onMessage);
      disconnect();
      left = true;
      // 離開首頁就收掉 worker 與畫布；dev 的 StrictMode 會拆了馬上重掛，畫布還在頁面上就留著
      setTimeout(() => stopEngine(home.key, state));
    };
  }, [router]);
  return <LiteCanvas unit={home} bootSrc={BOOT_SRC} workerSrc={WORKER_SRC} wrapperRef={mount} className="home-canvas" data-home="canvas" canvasClassName="" warmClassName="contents" />;
}
