"use client";

import { useEffect, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { LiteCanvas } from "@/lib/gl/LiteCanvas";
import { useLiteEngine } from "@/lib/gl/use-lite-engine";
import type { Insets } from "@/lib/hooks/useInsets";
import type { BoardView } from "@/components/morris/MorrisScene";
import { BOOT_URL } from "./generated/boot";
import { WORKER_SRC } from "./generated/worker-src";
import { morris } from "./unit";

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
  const state = useLiteEngine(morris, WORKER_SRC, insets, {
    onFail,
    onMessage: (data) => {
      if (data.type !== "cells") return;
      const r = data.rects as number[];
      buttons.current?.forEach((el, i) => {
        if (!el) return;
        const [x0, y0, x1, y1] = r.slice(i * 4, i * 4 + 4);
        el.style.transform = `translate(${x0}px,${y0}px)`;
        el.style.width = `${x1 - x0}px`; el.style.height = `${y1 - y0}px`;
      });
    },
  });
  // 掛上時也會跑：接上 worker 的當下補送現在的鏡頭與盤面
  useEffect(() => state.current?.worker.postMessage({ type: "view", view }), [state, view]);
  useEffect(() => state.current?.worker.postMessage({ type: "board", ...board }), [state, board]);

  return null;
}

/** 自己引擎的畫布：位置跟 MorrisStage 裡的棋盤區一樣（桌機鋪滿 svh、手機遊戲中是上面 27rem） */
export function MorrisLiteCanvas({ started = false }: { started?: boolean }) {
  return (
    <LiteCanvas
      unit={morris}
      bootUrl={BOOT_URL}
      workerSrc={WORKER_SRC}
      className={cn("pointer-events-none absolute inset-x-0 top-0 h-svh min-h-[32rem] max-md:h-[27rem] max-md:min-h-0", !started && "max-md:hidden")}
    />
  );
}
