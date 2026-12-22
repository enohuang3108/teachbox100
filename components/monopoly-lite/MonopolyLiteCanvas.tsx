"use client";

import { useEffect } from "react";
import { MONOPOLY_SKY } from "@/components/home/stage";
import { LiteCanvas } from "@/lib/gl/LiteCanvas";
import { engineOf, stopEngine } from "@/lib/gl/shell";
import { BOOT_URL } from "./generated/boot";
import { WORKER_SRC } from "./generated/worker-src";
import { monopoly } from "./unit";

/** 自己引擎的畫布：鋪滿遊戲那一塊（MonopolyGame 的 h-svh）；手機的設定頁由外層藏起來 */
export function MonopolyLiteCanvas() {
  // 結算頁沒有 LiteIsland，從那裡離開頁面時由這裡收掉引擎；晚一拍，StrictMode 掛回來時畫布還在就不收
  useEffect(() => () => {
    setTimeout(() => {
      const state = engineOf(monopoly.key);
      if (state) stopEngine(monopoly.key, state);
    }, 0);
  }, []);
  return (
    <LiteCanvas
      unit={monopoly}
      bootUrl={BOOT_URL}
      workerSrc={WORKER_SRC}
      data-monopoly-stage=""
      style={{ background: MONOPOLY_SKY }}
      className="pointer-events-none absolute inset-x-0 top-0 h-svh [#game-stage:fullscreen_&]:h-dvh"
    />
  );
}
