"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import type { ComponentType } from "react";
import type { DrawVersion } from "@/components/draw/types";

// 單元的 three.js 版，只在開發時有這一頁（next.config.js 的 pageExtensions，正式版不打包）：
// scripts/launcher/ 從這裡匯出場景檔，compare.mjs 拿它跟正式頁比對畫面。three.js 不能進 SSR
const page = (load: () => Promise<ComponentType>) => dynamic(load, { ssr: false });
const draw = (load: () => Promise<ComponentType<DrawVersion>>) =>
  page(async () => {
    const [Page, { default: Scene }] = await Promise.all([load(), import("@/components/draw/DrawScene")]);
    return () => <Page Scene={Scene} linkOf={(path) => path.replace(/^\/draw(?=\/|$)/, "/three/draw")} />;
  });

const PAGES: Record<string, ComponentType> = {
  cannon: page(async () => {
    const [{ CannonPage }, { default: Scene }] = await Promise.all([import("@/components/cannon/CannonPage"), import("@/components/cannon/CannonScene")]);
    return () => <CannonPage Scene={Scene} />;
  }),
  "coin-intro": page(async () => {
    const [{ IntroPage }, { default: Scene }] = await Promise.all([import("@/components/coin-intro/IntroPage"), import("@/components/coin-intro/IntroWorld")]);
    return () => <IntroPage Scene={Scene} />;
  }),
  monopoly: page(async () => {
    const [{ MonopolyPage }, { default: Game }] = await Promise.all([import("@/components/monopoly/MonopolyPage"), import("@/components/monopoly/ThreeGame")]);
    return () => <MonopolyPage Game={Game} preload={() => void import("@/components/monopoly/DiceScene").then((m) => m.loadAssets())} />;
  }),
  morris: page(async () => {
    const [{ MorrisPage }, { default: Scene }] = await Promise.all([import("@/components/morris/MorrisPage"), import("@/components/morris/MorrisScene")]);
    return () => <MorrisPage Scene={Scene} />;
  }),
  quest: page(async () => {
    const [{ QuestGame }, { QuestScene }] = await Promise.all([import("@/components/quest/QuestGame"), import("@/components/quest/QuestScene")]);
    return () => <QuestGame Scene={QuestScene} />;
  }),
  "rail-rush": page(async () => {
    const [{ RailRushPage }, { default: Scene }] = await Promise.all([import("@/components/rail-rush/RailRushPage"), import("@/components/rail-rush/RailScene")]);
    return () => <RailRushPage Scene={Scene} />;
  }),
  territory: page(async () => {
    const [{ TerritoryPage }, { default: Scene }] = await Promise.all([import("@/components/territory/TerritoryPage"), import("@/components/territory/TerritoryScene")]);
    return () => <TerritoryPage Scene={Scene} />;
  }),
  "ultimate-password": page(async () => {
    const [{ UltimatePasswordGame }, { default: Scene }] = await Promise.all([import("@/components/ultimate-password/UltimatePasswordGame"), import("@/components/ultimate-password/PasswordScene")]);
    return () => <UltimatePasswordGame Scene={Scene} />;
  }),
  draw: draw(async () => (await import("@/components/draw/HubPage")).HubPage),
  "draw/wheel": draw(async () => (await import("@/components/draw/WheelPage")).WheelPage),
  "draw/gacha": draw(async () => (await import("@/components/draw/GachaPage")).GachaPage),
  "draw/ladder": draw(async () => (await import("@/components/draw/LadderPage")).LadderPage),
  "draw/ichiban": draw(async () => (await import("@/components/draw/IchibanPage")).IchibanPage),
  "draw/dice": draw(async () => (await import("@/components/draw/DicePage")).DicePage),
};

export default function Page() {
  const Unit = PAGES[useParams<{ path: string[] }>().path.join("/")];
  return Unit ? <Unit /> : null;
}
