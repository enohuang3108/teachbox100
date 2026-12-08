import type { PageKey } from "@/app/pages.config";

/** 卡片底色，也是首頁漂浮方塊排成卡片時變成的顏色 */
const YELLOW = "#ffd468", SKY = "#bfe0ef", GREEN = "#b5dfc4", PINK = "#f6c3b4", SAND = "#f3e6c8", LILAC = "#c9cfee";

/**
 * 首頁最下面的教具目錄：依用途分三個 tab，每個單元剛好出現一次（lib/home-config.test.ts 會擋漏掛）。
 * 同一組裡照 GSC 搜尋點擊排序（docs/seo/history.md，2026-09-29），沒有流量資料的新單元排後面；
 * 金錢六個單元照學習順序。每組排滿四欄的整數列，格線才不會缺角。
 */
export const homeGroups: { key: string; title: string; units: [PageKey, string][] }[] = [
  {
    key: "tools",
    title: "課堂工具",
    units: [
      ["wheel", YELLOW], ["noise", LILAC], ["gacha", PINK], ["scoreboard", GREEN],
      ["timer", SKY], ["dice", SAND], ["ichiban", LILAC], ["ladder", YELLOW],
    ],
  },
  {
    key: "class",
    title: "全班一起玩",
    units: [
      ["memory", YELLOW], ["monopoly", PINK], ["quiz-territory", SAND], ["quiz-cannon", LILAC],
      ["rail-rush", GREEN], ["quiz-quest", SKY], ["quiz-morris", PINK], ["ultimate-password", YELLOW],
    ],
  },
  {
    key: "practice",
    title: "自己練習",
    units: [
      ["coin-introduction", YELLOW], ["coin-equivalent", SKY], ["coin-value", GREEN], ["coin-pay", PINK],
      ["coin-buy", SAND], ["coin-change", LILAC], ["clock-current-time", PINK], ["multiplication", GREEN],
    ],
  },
];
