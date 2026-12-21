"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { settle } from "@/lib/page-settled";
import { stopEngine, warmCanvas, type EngineState } from "@/lib/gl/shell";
import type { Insets } from "@/lib/hooks/useInsets";
import type { BoardView } from "@/components/morris/MorrisScene";
import { MORRIS_CANVAS_ID, MORRIS_KEY, startEngine } from "./boot";
import { BOOT_URL } from "./generated/boot";
import { SCENE, SCENE_SIZE } from "./generated/scene";
import { WORKER_SRC } from "./generated/worker-src";

// 離開頁面才收掉 worker；StrictMode 在開發時會先卸載再掛上，畫布只能交出去一次，所以晚一拍、掛回來就取消
let leaving: ReturnType<typeof setTimeout> | undefined;
const scene = { url: SCENE, size: SCENE_SIZE };

/**
 * MorrisScene（three.js）的替身，props 一樣，但不畫自己的畫布：接手 MorrisLiteCanvas 已經交給 worker 的那個，
 * 盤面、鏡頭、大小都用訊息告訴 worker。九顆格子按鈕還是 MorrisStage 的 DOM：worker 鏡頭一動就把格子投影後的外接框傳回來，這裡擺上去。
 */
export default function MorrisLite({
  view,
  board,
  insets,
  buttons,
  onFail,
}: {
  view: "tour" | "game";
  board: BoardView;
  insets: Insets;
  buttons: RefObject<(HTMLButtonElement | null)[]>;
  onFail: () => void;
}) {
  const state = useRef<EngineState | null>(null);
  const fail = useRef(onFail);
  fail.current = onFail;
  const last = useRef({ view, board });
  last.current = { view, board };

  useEffect(() => {
    clearTimeout(leaving);
    const lite = startEngine({ source: WORKER_SRC }, scene);
    state.current = lite;
    if (!lite) { settle(); fail.current(); return; }
    if (lite.failed) { settle(); fail.current(); }
    else if (lite.drawn) settle();
    lite.worker.postMessage({ type: "view", view: last.current.view });
    lite.worker.postMessage({ type: "board", ...last.current.board });
    const onMessage = ({ data }: MessageEvent) => {
      if (data.type === "drawn") settle();
      else if (data.type === "fail") { settle(); fail.current(); }
      else if (data.type === "cells") {
        const r = data.rects as number[];
        buttons.current?.forEach((el, i) => {
          if (!el) return;
          const [x0, y0, x1, y1] = r.slice(i * 4, i * 4 + 4);
          el.style.transform = `translate(${x0}px,${y0}px)`;
          el.style.width = `${x1 - x0}px`; el.style.height = `${y1 - y0}px`;
        });
      }
    };
    lite.worker.addEventListener("message", onMessage);
    return () => {
      lite.worker.removeEventListener("message", onMessage);
      leaving = setTimeout(() => stopEngine(MORRIS_KEY, lite), 0);
    };
  }, [buttons]);

  useEffect(() => {
    const lite = state.current, canvas = lite?.canvas;
    if (!lite || !canvas) return;
    const post = () => {
      if (canvas.clientWidth < 2) return;
      lite.worker.postMessage({ type: "resize", width: canvas.clientWidth, height: canvas.clientHeight, dpr: devicePixelRatio || 1, insets });
    };
    post();
    const observer = new ResizeObserver(post);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [insets]);
  useEffect(() => state.current?.worker.postMessage({ type: "view", view }), [view]);
  useEffect(() => state.current?.worker.postMessage({ type: "board", ...board }), [board]);

  return null;
}

/**
 * 自己引擎的畫布：伺服器 HTML 就有（不用等 hydrate），位置跟 MorrisStage 裡的棋盤區一樣（桌機鋪滿 svh、手機遊戲中是上面 27rem）。
 * 啟動程式是 <script async fetchpriority="high">：React 把它搬進 <head>，不等 CSS 就開 worker 下載場景檔，畫布一出現就接上。
 */
export function MorrisLiteCanvas({ started = false }: { started?: boolean }) {
  // 預熱過（滑到連結時）的畫布已經畫好第一格，直接放進來；hydrate 時一定沒有（直接開網址的畫布在 HTML 裡），兩邊一致
  const [warm] = useState(() => warmCanvas(MORRIS_KEY));
  // 站內換頁進來沒預熱：第一次渲染就開 worker（重複呼叫不會重開；伺服器上不跑）
  if (typeof window !== "undefined" && !warm) startEngine({ source: WORKER_SRC }, scene);
  return (
    <>
      <script async src={BOOT_URL} fetchPriority="high" />
      <div
        aria-hidden
        className={cn("pointer-events-none absolute inset-x-0 top-0 h-svh min-h-[32rem] max-md:h-[27rem] max-md:min-h-0", !started && "max-md:hidden")}
      >
        {warm ? (
          <div className="size-full" ref={(el) => { if (el && !warm.isConnected) el.appendChild(warm); }} />
        ) : (
          <canvas id={MORRIS_CANVAS_ID} className="size-full" suppressHydrationWarning />
        )}
      </div>
    </>
  );
}
