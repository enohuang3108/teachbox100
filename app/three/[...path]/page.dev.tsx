"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import type { ComponentType } from "react";
import type { DrawVersion } from "@/components/draw/types";
import type { Engine } from "@/components/practice/Spots";

// 單元的 three.js 版，只在開發時有這一頁（next.config.js 的 pageExtensions，正式版不打包）：
// scripts/launcher/ 從這裡匯出場景檔，compare.mjs 拿它跟正式頁比對畫面。three.js 不能進 SSR
const page = (load: () => Promise<ComponentType>) => dynamic(load, { ssr: false });
const draw = (load: () => Promise<ComponentType<DrawVersion>>) =>
  page(async () => {
    const [Page, { default: Scene }] = await Promise.all([load(), import("@/components/draw/DrawScene")]);
    return () => <Page Scene={Scene} linkOf={(path) => path.replace(/^\/draw(?=\/|$)/, "/three/draw")} />;
  });

/** 教學單元：頁面跟正式的同一份，只有畫 3D 的那一層換成 three.js */
const practice = (load: () => Promise<[ComponentType<{ Engine: Engine }>, Parameters<typeof import("@/components/practice/World").threeWorld>[0]]>) =>
  page(async () => {
    const [[Unit, place], { threeWorld }] = await Promise.all([load(), import("@/components/practice/World")]);
    const World = threeWorld(place);
    return () => <Unit Engine={World} />;
  });

const PAGES: Record<string, ComponentType> = {
  home: page(async () => {
    const [{ HomePage }, { HomeScene }] = await Promise.all([import("@/components/home/HomePage"), import("@/components/home/HomeScene")]);
    return () => <HomePage scene={<HomeScene />} />;
  }),
  cannon: page(async () => {
    const [{ CannonPage }, { default: Scene }] = await Promise.all([import("@/components/cannon/CannonPage"), import("@/components/cannon/CannonScene")]);
    return () => <CannonPage Scene={Scene} />;
  }),
  "coin-intro": page(async () => {
    const [{ IntroPage }, { default: Scene }] = await Promise.all([import("@/components/coin-intro/IntroPage"), import("@/components/coin-intro/IntroWorld")]);
    return () => <IntroPage Scene={Scene} />;
  }),
  clock: practice(async () => [(await import("@/components/clock/ClockPage")).ClockPage, (await import("@/components/clock/place")).clockPlace]),
  "coin-buy": practice(async () => [(await import("@/components/shop/BuyPage")).BuyPage, (await import("@/components/shop/place")).buyPlace]),
  "coin-hub": practice(async () => [(await import("@/components/coin-hub/CoinHubPage")).CoinHubPage, (await import("@/components/coin-hub/place")).hubPlace]),
  "coin-change": practice(async () => [(await import("@/components/coin/ChangePage")).ChangePage, (await import("@/components/coin/till-place")).tillPlace]),
  "coin-equivalent": practice(async () => [(await import("@/components/coin/EquivalentPage")).EquivalentPage, (await import("@/components/coin/balance-place")).balancePlace]),
  "coin-value": practice(async () => [(await import("@/components/coin/ValuePage")).ValuePage, (await import("@/components/coin/picnic-place")).picnicPlace]),
  multiplication: practice(async () => [(await import("@/components/multiplication/MultiplicationPage")).MultiplicationPage, (await import("@/components/multiplication/place")).farmPlace]),
  noise: practice(async () => [(await import("@/components/noise/NoisePage")).NoisePage, (await import("@/components/noise/place")).meadowPlace]),
  scoreboard: practice(async () => [(await import("@/components/scoreboard/ScoreboardPage")).ScoreboardPage, (await import("@/components/scoreboard/place")).fieldPlace]),
  "coin-pay": practice(async () => [(await import("@/components/shop/PayPage")).PayPage, (await import("@/components/shop/place")).payPlace]),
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
