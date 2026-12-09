import { hubs, pages } from "@/app/pages.config";

/** 首頁每一站的素色背景：開場、四座島、目錄。3D 與靜態圖共用，換上 3D 時底色才不會跳 */
export const STAGE_COLORS = ["#f7ecd2", "#dcdff2", "#cdebe3", "#ffe1a0", "#f9cfc4", "#fdfcf8"] as const;

type Spot = { x: number; y: number; w: number };

export const islandStill = (key: string) => `/images/home/islands/${key}.webp`;
export const ISLAND_SIZES = "(max-aspect-ratio: 4/5) 100vw, 40vw";

/** 靜態圖四周留白：圖寬是島寬的幾倍 */
export const STILL_MARGIN = 1.3;

/**
 * 開場時四座島落在畫面哪裡：x、y 是島中心（0–1，左上起算），w 是島寬佔畫面寬度的比例。
 * wide 給橫式螢幕，太扁時寬度再依高度縮；tall 給寬高比小於 4:5 的直式螢幕。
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
  /** 名牌在靜態圖上的高度（0–1），對齊 3D 裡的位置 */
  labelAt: number;
  wide: Spot;
  tall: Spot;
};

const unit = ({ path, title, slogan }: { path: string; title: string; slogan: string }) => ({ path, title, slogan });

export const ISLANDS: Island[] = [
  {
    key: "castle",
    ...unit(pages["quiz-cannon"]),
    enter: "玩城堡戰",
    play: "放火隕石",
    labelAt: 0.67,
    wide: { x: 0.195, y: 0.25, w: 0.315 },
    tall: { x: 0.49, y: 0.2, w: 0.8 },
  },
  {
    key: "rail",
    ...unit(pages["rail-rush"]),
    enter: "玩鋪軌大作戰",
    play: "開動火車",
    labelAt: 0.76,
    wide: { x: 0.8, y: 0.25, w: 0.26 },
    tall: { x: 0.745, y: 0.64, w: 0.45 },
  },
  {
    key: "monopoly",
    ...unit(pages.monopoly),
    enter: "玩教學大富翁",
    play: "擲骰子",
    labelAt: 0.84,
    wide: { x: 0.22, y: 0.75, w: 0.24 },
    tall: { x: 0.28, y: 0.735, w: 0.5 },
  },
  {
    key: "draw",
    ...unit(hubs.draw),
    enter: "開始抽籤",
    play: "抽一位",
    labelAt: 0.85,
    wide: { x: 0.8, y: 0.75, w: 0.2 },
    tall: { x: 0.7, y: 0.875, w: 0.44 },
  },
];

/** 太扁的橫式螢幕、太寬的直式平板，島都要縮一點才不會撞到標題 */
export const WIDE_LIMIT = 1.75;
export const TALL_LIMIT = 0.5;
