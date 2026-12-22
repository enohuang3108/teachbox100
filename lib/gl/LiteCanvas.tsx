"use client";

import { useState, type HTMLAttributes, type Ref } from "react";
import { warmCanvas } from "./shell";
import type { LiteUnit } from "./lite-unit";

/**
 * 自己引擎的畫布：伺服器 HTML 就有（不用等 hydrate）。啟動程式是 <script async fetchpriority="high">，
 * React 把它搬進 <head>，不等 CSS 就開 worker 下載場景檔，畫布一出現就接上。
 * 預熱過（滑到連結時）的畫布已經畫好第一格，直接放進來；hydrate 時一定沒有（直接開網址的畫布在 HTML 裡），兩邊一致。
 * 站內換頁進來沒預熱：第一次渲染就用跟著頁面來的 worker 程式碼開（重複呼叫不會重開；伺服器上不跑）。
 * bootUrl、workerSrc 來自單元的 generated/（scripts/launcher/build-worker.mjs）；workerSrc 很大，只有畫布元件引入。
 */
export function LiteCanvas({
  unit,
  bootUrl,
  workerSrc,
  canvasClassName = "size-full",
  warmClassName = "size-full",
  wrapperRef,
  ...wrapper
}: {
  unit: LiteUnit;
  bootUrl: string;
  workerSrc: string;
  canvasClassName?: string;
  warmClassName?: string;
  wrapperRef?: Ref<HTMLDivElement>;
} & HTMLAttributes<HTMLDivElement>) {
  const [warm] = useState(() => warmCanvas(unit.key));
  if (typeof window !== "undefined" && !warm) unit.start({ source: workerSrc });
  return (
    <>
      <script async src={bootUrl} fetchPriority="high" />
      <div aria-hidden ref={wrapperRef} {...wrapper}>
        {warm ? (
          <div className={warmClassName} ref={(el) => { if (el && !warm.isConnected) el.appendChild(warm); }} />
        ) : (
          <canvas id={unit.canvasId} className={canvasClassName} suppressHydrationWarning />
        )}
      </div>
    </>
  );
}
