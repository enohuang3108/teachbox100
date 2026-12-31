import { hubs, pages } from "@/app/pages.config";

/** 抽籤島的底色：首頁開場以前的米色，首頁改成近白之後抽籤頁維持原樣 */
export const DRAW_SKY = "#f7ecd2";
/** 大富翁島的底色：以前跟首頁第三站共用，首頁改成整頁一色之後留在這裡 */
export const MONOPOLY_SKY = "#ffe1a0";
/** 單元以外每一頁的底色（首頁、我的教材、關於、404、學生加入…），2026-12-29 定案統一。首頁的開場、四站、目錄也整頁同一色。3D 與靜態圖共用，換上 3D 時底色才不會跳 */
const SKY = "#f8f3e8";
export const STAGE_COLORS = [SKY, SKY, SKY, SKY, SKY, SKY] as const;

type Spot = { x: number; y: number; w: number };

export const islandStill = (key: string) => `/images/home/islands/${key}.webp`;
export const ISLAND_SIZES = "(max-aspect-ratio: 4/5) 100vw, 40vw";
/** 開場右下角那角浮島的靜態圖，跟 3D 開場同構圖、透明底；直式螢幕用 TALL（scripts/home-stills.mjs） */
export const CORNER_STILL = "/images/home/corner.webp";
export const CORNER_STILL_TALL = "/images/home/corner-tall.webp";

/**
 * 四座島在世界裡的相對位置：當年開場時它們排在畫面四角，x、y 是島中心（0–1，左上起算），
 * w 是島寬佔畫面寬度的比例。wide 給橫式螢幕，tall 給寬高比小於 4:5 的直式螢幕。
 */
type Island = {
  key: string;
  path: string;
  title: string;
  slogan: string;
  /** 進單元的主按鈕 */
  enter: string;
  /** 觸發點擊效果的按鈕，只有 3D 畫面才出現 */
  play: string;
  /** 這一站佔幾 svh：火車在這一站要開多遠，捲動就給多長 */
  span: number;
  wide: Spot;
  tall: Spot;
};

const unit = ({ path, title, slogan }: { path: string; title: string; slogan: string }) => ({ path, title, slogan });

export const ISLANDS: Island[] = [
  {
    key: "castle",
    span: 215,
    ...unit(pages["quiz-cannon"]),
    enter: "玩城堡戰",
    play: "放火隕石",
    wide: { x: 0.195, y: 0.25, w: 0.315 },
    tall: { x: 0.49, y: 0.2, w: 0.8 },
  },
  {
    key: "rail",
    span: 190,
    ...unit(pages["rail-rush"]),
    enter: "玩全線通車",
    play: "開動火車",
    wide: { x: 0.8, y: 0.25, w: 0.26 },
    tall: { x: 0.745, y: 0.64, w: 0.45 },
  },
  {
    key: "monopoly",
    span: 150,
    ...unit(pages.monopoly),
    enter: "玩教學大富翁",
    play: "擲骰子",
    wide: { x: 0.22, y: 0.75, w: 0.24 },
    tall: { x: 0.28, y: 0.735, w: 0.5 },
  },
  {
    key: "draw",
    span: 115,
    ...unit(hubs.draw),
    enter: "開始抽籤",
    play: "抽一位",
    wide: { x: 0.8, y: 0.75, w: 0.2 },
    tall: { x: 0.7, y: 0.875, w: 0.44 },
  },
];

/** 太扁的橫式螢幕、太寬的直式平板，島都要縮一點才不會撞到標題 */
export const WIDE_LIMIT = 1.75;
export const TALL_LIMIT = 0.5;
