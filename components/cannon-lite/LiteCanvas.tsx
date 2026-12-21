"use client";

import { cn } from "@/lib/utils";
import { useState } from "react";
import { LITE_CANVAS_ID, startEngine, type LiteState } from "./boot";
import { BOOT_URL } from "./generated/boot";
import { WORKER_SRC } from "./generated/worker-src";
import { CANNON_SCENE } from "./generated/scene";

/**
 * 自己引擎的畫布：伺服器 HTML 就有（不用等 hydrate），位置跟 CannonStage 裡 three.js 的畫布一樣（鋪滿寬、svh 高）。
 * 啟動程式是 <script async fetchpriority="high">：React 把它搬進 <head>，不等 CSS 就開 worker 下載場景檔，畫布一出現就接上。
 * 手機的設定頁不畫 3D，跟 CannonStage 一樣藏起來；遊戲中跟 CannonStage 的場景一樣是上面 28rem。
 */
export function LiteCanvas({ started = false }: { started?: boolean }) {
  // 預熱過（滑到連結時）的畫布已經畫好第一格，直接放進來；hydrate 時一定沒有（直接開網址的畫布在 HTML 裡），兩邊一致
  const [warm] = useState(() => {
    const state = typeof window !== "undefined" ? (window as Window & { __cannonLite?: LiteState }).__cannonLite : undefined;
    return state?.canvas && !state.canvas.isConnected ? state.canvas : null;
  });
  // 站內換頁進來沒預熱：第一次渲染就開 worker（重複呼叫不會重開；伺服器上不跑）
  if (typeof window !== "undefined" && !warm) startEngine({ source: WORKER_SRC }, CANNON_SCENE);
  return (
    <>
      <script async src={BOOT_URL} fetchPriority="high" />
      {/* 跟 CannonStage 的場景同一塊：桌機鋪滿 svh；手機設定頁不畫 3D，遊戲中是上面 28rem */}
      <div
        aria-hidden
        className={cn("pointer-events-none absolute inset-x-0 top-0 h-svh min-h-[32rem] max-md:h-[28rem] max-md:min-h-0", !started && "max-md:hidden")}
      >
        {warm ? (
          <div className="size-full" ref={(el) => { if (el && !warm.isConnected) el.appendChild(warm); }} />
        ) : (
          <canvas id={LITE_CANVAS_ID} className="size-full" suppressHydrationWarning />
        )}
      </div>
    </>
  );
}
