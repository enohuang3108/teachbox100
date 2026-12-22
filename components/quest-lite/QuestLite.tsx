"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { SceneProps } from "@/components/quest/QuestStage";
import { LiteCanvas } from "@/lib/gl/LiteCanvas";
import { useLiteEngine } from "@/lib/gl/use-lite-engine";
import { cn } from "@/lib/utils";
import { BOOT_URL } from "./generated/boot";
import { WORKER_SRC } from "./generated/worker-src";
import { quest, viewOf } from "./unit";

/**
 * QuestScene（three.js）的替身，props 一樣，但不畫自己的畫布：接手 QuestLiteCanvas 已經交給 worker 的那個，
 * 局面、換景、大小都用訊息告訴 worker。走到了、打中了由 worker 傳回來；seq 對不上的是上一個局面的，不理。
 */
export function QuestLite({ view, state, insets, approaching, flat, onArrival, onContact, onFail }: SceneProps) {
  const seq = useRef({ state: 0, show: 0 });
  const engine = useLiteEngine(quest, WORKER_SRC, insets, {
    onFail,
    onMessage(data) {
      if (flat) return;
      if (data.type === "contact" && data.seq === seq.current.state) onContact(data.animated as boolean);
      else if (data.type === "arrival" && data.seq === seq.current.show) onArrival();
    },
  });

  // 先送局面再送換景：走向哪一隻看的是局面。掛上時也會跑，接上 worker 的當下補送
  useEffect(() => engine.current?.worker.postMessage({ type: "state", state: viewOf(state), seq: ++seq.current.state }), [engine, state]);
  useEffect(() => engine.current?.worker.postMessage({ type: "show", view, approaching, seq: ++seq.current.show }), [engine, view, approaching, state.stage]);
  // 換成靜態圖：畫布在舞台外面，自己藏起來
  useLayoutEffect(() => {
    const canvas = document.getElementById(quest.canvasId);
    if (canvas) canvas.style.visibility = flat ? "hidden" : "";
  }, [flat]);

  return null;
}

/** 自己引擎的畫布：位置跟 QuestGame 的浮島一樣（桌機鋪滿 svh、手機遊玩時是上面一塊，設定頁只有設定卡） */
export function QuestLiteCanvas({ started = false }: { started?: boolean }) {
  return (
    <LiteCanvas
      unit={quest}
      bootUrl={BOOT_URL}
      workerSrc={WORKER_SRC}
      canvasClassName="size-full bg-paper-warm"
      className={cn("pointer-events-none absolute inset-x-0 top-0 h-svh min-h-[32rem] max-md:h-[min(34rem,62svh)] max-md:min-h-0", !started && "max-md:hidden")}
    />
  );
}
