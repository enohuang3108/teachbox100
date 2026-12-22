"use client";

import { engineOf, stopEngine } from "@/lib/gl/shell";
import { LiteCanvas } from "@/lib/gl/LiteCanvas";
import { useEffect, useRef } from "react";
import { BOOT_URL } from "./generated/boot";
import { WORKER_SRC } from "./generated/worker-src";
import { connectStage } from "./stage";
import { home } from "./unit";

/** 首頁自己引擎的畫布（lib/gl/LiteCanvas.tsx），接上捲動舞台（stage.ts） */
export function HomeLiteCanvas() {
  const mount = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = mount.current?.closest<HTMLElement>(".home"), state = engineOf(home.key);
    if (!root || !state) return;
    const stop = connectStage(root, state);
    return () => {
      stop();
      // 離開首頁就收掉 worker 與畫布；dev 的 StrictMode 會拆了馬上重掛，畫布還在頁面上就留著
      setTimeout(() => stopEngine(home.key, state));
    };
  }, []);
  return <LiteCanvas unit={home} bootUrl={BOOT_URL} workerSrc={WORKER_SRC} wrapperRef={mount} className="home-canvas" data-home="canvas" canvasClassName="" warmClassName="contents" />;
}
