"use client";

import { useEffect, useRef, useState } from "react";
import { HOME_CANVAS_ID, startHome, type HomeLiteState } from "./boot";
import { BOOT_URL } from "./generated/boot";
import { HOME_REST, HOME_REST_SIZE, HOME_SCENE, HOME_SCENE_SIZE } from "./generated/scene";
import { WORKER_SRC } from "./generated/worker-src";
import { connectStage } from "./stage";

/**
 * 首頁自己引擎的畫布：伺服器 HTML 就有（不用等 hydrate），啟動程式在 <head> 一跑就接上。
 * 站內換頁進來時啟動程式已經跑過、或根本沒載：第一次渲染就用同一份程式開 worker（重複呼叫不會重開）。
 */
export function HomeLiteCanvas() {
  // 預熱過（滑到連結時）的畫布已經畫好開場，直接放進來；hydrate 時一定沒有（直接開網址的畫布在 HTML 裡），兩邊一致
  const [warm] = useState(() => {
    const state = typeof window !== "undefined" ? (window as Window & { __homeLite?: HomeLiteState }).__homeLite : undefined;
    return state?.canvas && !state.canvas.isConnected ? state.canvas : null;
  });
  if (typeof window !== "undefined" && !warm) startHome({ source: WORKER_SRC }, { url: HOME_SCENE, size: HOME_SCENE_SIZE, rest: { url: HOME_REST, size: HOME_REST_SIZE } });
  const mount = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const w = window as Window & { __homeLite?: HomeLiteState };
    const root = mount.current?.closest<HTMLElement>(".home"), state = w.__homeLite;
    if (!root || !state) return;
    const stop = connectStage(root, state);
    return () => {
      stop();
      // 離開首頁就收掉 worker 與畫布；dev 的 StrictMode 會拆了馬上重掛，畫布還在頁面上就留著
      setTimeout(() => {
        if (state.canvas?.isConnected || w.__homeLite !== state) return;
        state.worker.postMessage({ type: "dispose" });
        delete w.__homeLite;
      });
    };
  }, []);
  return (
    <>
      <script async src={BOOT_URL} fetchPriority="high" />
      <div ref={mount} className="home-canvas" data-home="canvas" aria-hidden>
        {warm ? (
          <div className="contents" ref={(el) => { if (el && !warm.isConnected) el.appendChild(warm); }} />
        ) : (
          <canvas id={HOME_CANVAS_ID} suppressHydrationWarning />
        )}
      </div>
    </>
  );
}
