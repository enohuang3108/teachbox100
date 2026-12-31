"use client";

import { useState, type HTMLAttributes, type Ref } from "react";
import { InlineBoot } from "./InlineBoot";
import { engineOf, warmCanvas } from "./shell";
import type { LiteUnit } from "./lite-unit";

/**
 * 自己引擎的畫布：伺服器 HTML 就有（不用等 hydrate）。引擎與啟動程式也在 HTML 裡（InlineBoot.tsx），
 * 不等 CSS 就開 worker 下載場景檔、接上畫布。
 * 預熱過（滑到連結時）的畫布已經畫好第一格，直接放進來；hydrate 時一定沒有（直接開網址的畫布在 HTML 裡），兩邊一致。
 * 站內換頁進來沒預熱：第一次渲染就用跟著頁面來的 worker 程式碼開（重複呼叫不會重開；伺服器上不跑）。
 * bootSrc、workerSrc 來自單元的 generated/worker-src.ts（scripts/launcher/build-worker.mjs）；很大，只有畫布元件引入。
 */
export function LiteCanvas({
  unit,
  bootSrc,
  workerSrc,
  canvasClassName = "size-full",
  warmClassName = "size-full",
  wrapperRef,
  ...wrapper
}: {
  unit: LiteUnit;
  bootSrc: string;
  workerSrc: string;
  canvasClassName?: string;
  warmClassName?: string;
  wrapperRef?: Ref<HTMLDivElement>;
} & HTMLAttributes<HTMLDivElement>) {
  const [warm] = useState(() => warmCanvas(unit.key));
  // 預熱過也要說一聲：引擎檔要是沒抓到，就用頁面帶來的這份
  if (typeof window !== "undefined" && (!warm || engineOf(unit.key))) unit.start({ source: workerSrc });
  return (
    <>
      <div aria-hidden ref={wrapperRef} {...wrapper}>
        {warm ? (
          <div className={warmClassName} ref={(el) => { if (el && !warm.isConnected) el.appendChild(warm); }} />
        ) : (
          <canvas id={unit.canvasId} className={canvasClassName} suppressHydrationWarning />
        )}
      </div>
      <InlineBoot unitKey={unit.key} workerSrc={workerSrc} bootSrc={bootSrc} />
    </>
  );
}
