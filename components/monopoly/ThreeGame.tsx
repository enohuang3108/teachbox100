"use client";

import dynamic from "next/dynamic";
import { BoardIsland } from "./BoardIsland";
import MonopolyGame, { type GameProps } from "./MonopolyGame";

const DiceScene = dynamic(() => import("./DiceScene"), { ssr: false });

/** three.js 版的大富翁 */
export default function ThreeGame(props: GameProps) {
  return <MonopolyGame Island={BoardIsland} DiceScene={DiceScene} {...props} />;
}
