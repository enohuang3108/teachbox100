"use client";

import { useLayoutEffect } from "react";
import MonopolyGame, { type GameProps } from "@/components/monopoly/MonopolyGame";
import { LiteDice } from "./LiteDice";
import { LiteIsland, showStage } from "./LiteIsland";
import { useMonopolyStore } from "@/lib/monopoly/store";

/** 自己引擎的大富翁：遊戲本體跟 three.js 版（components/monopoly/ThreeGame.tsx）同一份 */
export default function LiteGame(props: GameProps) {
  // 結算畫面重新整理：LiteIsland 不會掛上，沒人藏畫布
  useLayoutEffect(() => { if (useMonopolyStore.getState().game?.phase === "gameover") showStage(false); }, []);
  return <MonopolyGame Island={LiteIsland} DiceScene={LiteDice} {...props} />;
}
