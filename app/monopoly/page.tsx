"use client";

import dynamic from "next/dynamic";
import { MonopolyPage } from "@/components/monopoly/MonopolyPage";
import { MonopolyLiteCanvas } from "@/components/monopoly-lite/MonopolyLiteCanvas";

// howler 只在瀏覽器跑；頁面其他部分照常 SSR，說明與 FAQ 才進得了 HTML
const loadGame = () => import("@/components/monopoly-lite/LiteGame");
// 頁面的 JS 一跑就開始抓，不等 hydrate 完才排隊。只在自己這頁：別頁預抓這一頁時，這個模組也會被執行
if (typeof window !== "undefined" && location.pathname === "/monopoly") void loadGame();
const Game = dynamic(loadGame, { ssr: false });
const preload = () => void loadGame();
const canvas = <MonopolyLiteCanvas />;

export default function Page() {
  return <MonopolyPage Game={Game} preload={preload} canvas={canvas} />;
}
