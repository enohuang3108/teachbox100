"use client";

import dynamic from "next/dynamic";
import { MonopolyPage } from "@/components/monopoly/MonopolyPage";
import { MonopolyLiteCanvas } from "@/components/monopoly-lite/MonopolyLiteCanvas";

// 實驗：大富翁改用自己的引擎（components/monopoly-lite/），跟 /monopoly 並排比較。不進目錄、不給搜尋引擎收
const loadGame = () => import("@/components/monopoly-lite/LiteGame"); // howler 只在瀏覽器跑
if (typeof window !== "undefined" && location.pathname === "/monopoly-lite") void loadGame();
const Game = dynamic(loadGame, { ssr: false });
const preload = () => void loadGame();
const canvas = <MonopolyLiteCanvas />;

export default function Page() {
  return <MonopolyPage Game={Game} preload={preload} canvas={canvas} />;
}
