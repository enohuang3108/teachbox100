"use client";

import dynamic from "next/dynamic";
import { MonopolyPage } from "@/components/monopoly/MonopolyPage";

// three.js 與 howler 只在瀏覽器跑；頁面其他部分照常 SSR，說明與 FAQ 才進得了 HTML
const loadGame = () => import("@/components/monopoly/ThreeGame");
// 頁面的 JS 一跑就開始抓 3D，不等 hydrate 完才排隊；白板網路上差約半秒。
// 只在自己這頁：別頁預抓這一頁時，這個模組也會被執行
if (typeof window !== "undefined" && location.pathname === "/monopoly") void loadGame();
const Game = dynamic(loadGame, { ssr: false });

function preload() {
  void loadGame();
  // 直接解析好模型與動作檔留在記憶體；只 fetch 會被 max-age=0 逼著擲骰時再抓一次
  import("@/components/monopoly/DiceScene")
    .then((m) => m.loadAssets())
    .catch(() => {}); // 失敗就等擲骰時再載，DiceScene 自己有退回 emoji
}

export default function Page() {
  return <MonopolyPage Game={Game} preload={preload} />;
}
