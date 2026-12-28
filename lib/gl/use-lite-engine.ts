"use client";

import { useEffect, useRef } from "react";
import { settle } from "@/lib/page-settled";
import { UNMEASURED, type Insets } from "@/lib/hooks/useInsets";
import { stopEngine, type EngineState } from "./shell";
import { watchStall } from "./stall-report";
import type { LiteUnit } from "./lite-unit";

// 離開頁面才收掉 worker；StrictMode 在開發時會先卸載再掛上，畫布只能交出去一次，所以晚一拍、掛回來就取消
const leaving = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * 單元的 3D 元件（three.js 版的替身）接上已經開好的 worker：第一格畫好或起不來就 settle()，
 * 畫布大小與 insets 變了就送 resize，離開頁面收掉 worker。
 * onStart：接上的當下（補送現在的狀態）；onMessage：worker 送來的其他訊息；onFail：沒有 OffscreenCanvas、WebGL2 或引擎出錯。
 * 回傳的 ref 是 worker 的狀態（沒開成是 null），單元用它 postMessage。
 */
export function useLiteEngine(
  unit: LiteUnit,
  workerSrc: string,
  insets: Insets,
  handlers: { onStart?: (state: EngineState) => void; onMessage?: (data: { type: string; [k: string]: unknown }, state: EngineState) => void; onFail?: () => void },
  /** path：要去的網址，換頁當下 location 還是舊的才要給。grace：離開後幾毫秒才收掉，好幾頁共用一個 worker 的給下一頁時間接手 */
  { path, grace = 0 }: { path?: string; grace?: number } = {},
) {
  const state = useRef<EngineState | null>(null);
  const hidden = useRef(false);
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    clearTimeout(leaving.get(unit.key));
    const lite = unit.start({ source: workerSrc }, undefined, undefined, path);
    state.current = lite;
    if (!lite || lite.failed) { settle(); latest.current.onFail?.(); if (!lite) return; }
    else if (lite.drawn) settle();
    latest.current.onStart?.(lite);
    const onMessage = ({ data }: MessageEvent) => {
      if (data.type === "drawn") settle();
      else if (data.type === "fail") { settle(); latest.current.onFail?.(); }
      else latest.current.onMessage?.(data, lite);
    };
    lite.worker.addEventListener("message", onMessage);
    const unwatch = lite.failed ? undefined : watchStall(lite, unit.key);
    return () => {
      unwatch?.();
      lite.worker.removeEventListener("message", onMessage);
      leaving.set(unit.key, setTimeout(() => stopEngine(unit.key, lite), grace));
    };
  }, [unit, workerSrc, path, grace]);

  useEffect(() => {
    const lite = state.current, canvas = lite?.canvas;
    if (!lite || !canvas) return; // 畫布還沒交出去：交出去時已經用同一套公式算好大小
    if (canvas.clientWidth < 2) hidden.current = true; // 手機的設定頁把舞台藏起來
    if (insets === UNMEASURED) return; // 沿用啟動程式的估計；照送的話 React 接手時鏡頭會跳到畫面正中央再跳回來
    const post = () => {
      if (canvas.clientWidth < 2) { hidden.current = true; return; }
      // appeared：藏著的舞台剛露出來，鏡頭要直接就位（stage.settling）
      lite.worker.postMessage({ type: "resize", width: canvas.clientWidth, height: canvas.clientHeight, dpr: devicePixelRatio || 1, insets, appeared: hidden.current });
      hidden.current = false;
    };
    post();
    const observer = new ResizeObserver(post);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [insets]);

  return state;
}
