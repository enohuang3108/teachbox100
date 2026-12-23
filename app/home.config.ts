import type { PageKey } from "@/app/pages.config";

/** 一個單元，與「找教具」篩選用的標籤。工具不分人數，沒有合作或比賽之分的就不寫 play */
export interface HomeUnit {
  key: PageKey;
  players?: ("solo" | "duel" | "many")[];
  play?: "team" | "race";
}

const solo = (key: PageKey): HomeUnit => ({ key, players: ["solo"] });

/**
 * 首頁最下面的「找教具」：分三欄，每個單元剛好出現一次（lib/home-config.test.ts 會擋漏掛）。
 * 同一組裡照 GSC 搜尋點擊排序（docs/seo/history.md，2026-09-29），沒有流量資料的新單元排後面；
 * 金錢六個單元照學習順序。每組 8 個，三欄才會一樣高。
 */
export const homeGroups: { key: string; title: string; units: HomeUnit[] }[] = [
  {
    key: "tools",
    title: "工具",
    units: [
      { key: "wheel" }, { key: "noise" }, { key: "gacha" }, { key: "scoreboard" },
      { key: "timer" }, { key: "dice" }, { key: "ichiban" }, { key: "ladder" },
    ],
  },
  {
    key: "teaching",
    title: "教學",
    units: [
      solo("coin-introduction"), solo("coin-equivalent"), solo("coin-value"), solo("coin-pay"),
      solo("coin-buy"), solo("coin-change"), solo("clock-current-time"), solo("multiplication"),
    ],
  },
  {
    key: "games",
    title: "遊戲",
    units: [
      { key: "memory", players: ["solo", "many"] },
      { key: "monopoly", players: ["many"], play: "race" },
      { key: "quiz-territory", players: ["duel", "many"], play: "race" },
      { key: "quiz-cannon", players: ["duel", "many"], play: "race" },
      { key: "rail-rush", players: ["solo", "many"], play: "team" },
      { key: "quiz-quest", players: ["solo", "many"], play: "team" },
      { key: "quiz-morris", players: ["duel", "many"], play: "race" },
      { key: "ultimate-password", players: ["many"], play: "team" },
    ],
  },
];

/** 「找教具」上方的三組標籤，每組前面都有一個「不限」 */
export const homeFilters = [
  { key: "kind", title: "類型", options: homeGroups.map(({ key, title }) => ({ value: key, label: title })) },
  { key: "players", title: "人數", options: [{ value: "solo", label: "單人" }, { value: "duel", label: "雙人對戰" }, { value: "many", label: "多人" }] },
  { key: "play", title: "玩法", options: [{ value: "team", label: "合作" }, { value: "race", label: "比賽" }] },
] as const;
