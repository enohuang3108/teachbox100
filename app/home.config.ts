import type { PageKey } from "@/app/pages.config";

/**
 * 首頁最下面的「找教具」：分三欄，每個單元剛好出現一次（lib/home-config.test.ts 會擋漏掛）。
 * 同一組裡照 GSC 搜尋點擊排序（docs/seo/history.md，2026-09-29），沒有流量資料的新單元排後面；
 * 金錢六個單元照學習順序。每組 8 個，三欄才會一樣高。
 */
export const homeGroups: { key: string; title: string; units: PageKey[] }[] = [
  {
    key: "tools",
    title: "工具",
    units: ["wheel", "noise", "gacha", "scoreboard", "timer", "dice", "ichiban", "ladder"],
  },
  {
    key: "teaching",
    title: "教學",
    units: [
      "coin-introduction", "coin-equivalent", "coin-value", "coin-pay",
      "coin-buy", "coin-change", "clock-current-time", "multiplication",
    ],
  },
  {
    key: "games",
    title: "遊戲",
    units: [
      "memory", "monopoly", "quiz-territory", "quiz-cannon",
      "rail-rush", "quiz-quest", "quiz-morris", "ultimate-password",
    ],
  },
];

/**
 * 「找教具」上方的分類，一次選一個。照老師「現在要做什麼」分，不照教具的屬性（人數、玩法）分，
 * 所以一個單元可以同時在好幾類。每個單元至少要在一類（lib/home-config.test.ts）。
 * 選了之後照這裡的順序排。
 */
export const homeFilters: { key: string; label: string; units: PageKey[] }[] = [
  { key: "draw", label: "抽籤", units: ["wheel", "gacha", "ichiban", "ladder", "dice"] },
  { key: "class", label: "班級經營", units: ["timer", "noise", "scoreboard", "wheel", "gacha", "ladder", "ichiban"] },
  {
    key: "math",
    label: "數學練習",
    units: [
      "coin-introduction", "coin-equivalent", "coin-value", "coin-pay",
      "coin-buy", "coin-change", "clock-current-time", "multiplication",
    ],
  },
  { key: "race", label: "分組比賽", units: ["quiz-territory", "quiz-cannon", "quiz-morris", "monopoly", "memory"] },
  { key: "team", label: "全班合作", units: ["quiz-quest", "rail-rush", "ultimate-password"] },
  {
    key: "solo",
    label: "一個人玩",
    units: [
      "memory", "quiz-quest", "rail-rush", "multiplication", "clock-current-time", "coin-introduction",
      "coin-equivalent", "coin-value", "coin-pay", "coin-buy", "coin-change",
    ],
  },
];
