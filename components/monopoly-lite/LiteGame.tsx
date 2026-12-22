"use client";

import MonopolyGame, { type GameProps } from "@/components/monopoly/MonopolyGame";
import { LiteDice } from "./LiteDice";
import { LiteIsland } from "./LiteIsland";

/** 自己引擎的大富翁：遊戲本體跟 three.js 版（components/monopoly/ThreeGame.tsx）同一份 */
export default function LiteGame(props: GameProps) {
  return <MonopolyGame Island={LiteIsland} DiceScene={LiteDice} {...props} />;
}
