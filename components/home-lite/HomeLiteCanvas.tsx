"use client";

import { getTheme, onThemeChange } from "@/components/home/theme";
import { engineOf, stopEngine } from "@/lib/gl/shell";
import { LiteCanvas } from "@/lib/gl/LiteCanvas";
import { useEffect, useRef } from "react";
import { BOOT_SRC, WORKER_SRC } from "./generated/worker-src";
import { connectStage } from "./stage";
import { home } from "./unit";

/** 首頁自己引擎的畫布（lib/gl/LiteCanvas.tsx），接上捲動舞台（stage.ts） */
export function HomeLiteCanvas() {
  const mount = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = mount.current?.closest<HTMLElement>(".home"), state = engineOf(home.key);
    if (!root || !state) return;
    const stop = connectStage(root, state);
    // 導覽列換配色：worker 只換顏色，不重新下載。預熱過的引擎可能是換之前開的，接上時再說一次
    const dye = () => state.worker.postMessage({ type: "theme", theme: getTheme() });
    dye();
    const off = onThemeChange(dye);
    return () => {
      off();
      stop();
      // 離開首頁就收掉 worker 與畫布；dev 的 StrictMode 會拆了馬上重掛，畫布還在頁面上就留著
      setTimeout(() => stopEngine(home.key, state));
    };
  }, []);
  return <LiteCanvas unit={home} bootSrc={BOOT_SRC} workerSrc={WORKER_SRC} wrapperRef={mount} className="home-canvas" data-home="canvas" canvasClassName="" warmClassName="contents" />;
}
