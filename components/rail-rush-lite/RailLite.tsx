"use client";

import { useEffect, useRef, useState } from "react";
import type { SceneProps } from "@/components/rail-rush/RailScene";
import { playRect } from "@/components/rail-rush/view";
import { LiteCanvas } from "@/lib/gl/LiteCanvas";
import { setupPageView } from "@/lib/gl/lite-unit";
import { useLiteEngine } from "@/lib/gl/use-lite-engine";
import type { Game } from "@/lib/rail-rush/game";
import { cn } from "@/lib/utils";
import { BOOT_URL } from "./generated/boot";
import { WORKER_SRC } from "./generated/worker-src";
import { firstMap, forgetMap, railRush } from "./unit";

/**
 * RailScene（three.js）的替身，props 一樣，但不畫自己的畫布：接手 RailLiteCanvas 已經交給 worker 的那個，局面與版面用訊息告訴 worker。
 * 起不來時沒有場景，格子按鈕與勝負照常運作（跟 three.js 版拿不到 WebGL 時一樣）。
 */
export default function RailLite({ game, stepMs, scene, play, insets }: SceneProps) {
  // useInsets 量到之前先給四個 0；照送的話鏡頭會跳到畫面正中央再跳回來，所以先沿用啟動程式的估計
  const [unmeasured] = useState(insets);
  const [guess] = useState(() => setupPageView().insets);
  const state = useLiteEngine(railRush, WORKER_SRC, insets === unmeasured ? guess : insets, {});

  // 地圖按鈕格在哪：遊戲中的平行鏡頭要跟它重合。畫布大小由 useLiteEngine 送
  useEffect(() => {
    const map = play.current;
    if (!map) return;
    const post = () => {
      const rect = playRect(map);
      if (rect) state.current?.worker.postMessage({ type: "play", ...rect });
    };
    post();
    const observer = new ResizeObserver(post);
    observer.observe(map);
    if (map.parentElement) observer.observe(map.parentElement);
    return () => observer.disconnect();
  }, [play, state]);

  // 啟動程式已經把第一張地圖交給 worker 畫了；同一張地圖的 goal 一直是同一個物件
  const drawn = useRef<Game["goal"] | null>(null);
  useEffect(() => {
    drawn.current ??= firstMap().goal;
    state.current?.worker.postMessage({ type: "sync", game, stepMs, fresh: drawn.current !== game.goal, scene });
    drawn.current = game.goal;
  }, [game, stepMs, scene, state]);

  useEffect(() => forgetMap, []);

  return null;
}

/** 自己引擎的畫布：位置跟 RailStage 的場景一樣（鋪滿整個螢幕；手機的設定頁只有設定卡） */
export function RailLiteCanvas({ started = false }: { started?: boolean }) {
  return (
    <LiteCanvas
      unit={railRush}
      bootUrl={BOOT_URL}
      workerSrc={WORKER_SRC}
      className={cn("pointer-events-none absolute inset-x-0 top-0 h-svh [#game-stage:fullscreen_&]:h-dvh", !started && "max-md:hidden")}
    />
  );
}
