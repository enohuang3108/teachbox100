import type { PageKey } from "@/app/pages.config";

/** 說明最下面的「相關教具」最多放幾個（使用者 2027-01-01 定案） */
export const RELATED_MAX = 5;

/**
 * 每個單元與分類頁的相關教具，最相關的排前面。挑「同一堂課會一起用」或「學完接著練」的，不是同分類就全放。
 * 搜尋引擎也靠這些連結看出單元之間的關係，所以每個單元至少要有別頁連過來（lib/related-units.test.ts）。
 */
export const RELATED: Record<PageKey | "coin" | "draw", PageKey[]> = {
  coin: ["clock-current-time", "multiplication", "memory", "monopoly"],
  draw: ["scoreboard", "timer", "noise"],
  "coin-introduction": ["coin-equivalent", "coin-value", "coin-pay", "memory"],
  "coin-equivalent": ["coin-introduction", "coin-value", "coin-pay", "coin-change"],
  "coin-value": ["coin-equivalent", "coin-pay", "coin-buy", "multiplication"],
  "coin-pay": ["coin-buy", "coin-change", "coin-value", "coin-equivalent"],
  "coin-buy": ["coin-pay", "coin-change", "coin-value", "monopoly"],
  "coin-change": ["coin-buy", "coin-pay", "coin-value", "monopoly"],
  "clock-current-time": ["timer", "multiplication", "coin-introduction", "memory"],
  multiplication: ["clock-current-time", "coin-value", "memory", "dice"],
  memory: ["quiz-morris", "multiplication", "clock-current-time", "coin-introduction"],
  wheel: ["gacha", "ladder", "dice", "ichiban", "scoreboard"],
  gacha: ["wheel", "ichiban", "ladder", "scoreboard"],
  ichiban: ["gacha", "wheel", "dice", "scoreboard"],
  ladder: ["wheel", "gacha", "dice", "scoreboard"],
  dice: ["wheel", "ladder", "monopoly", "multiplication"],
  timer: ["noise", "scoreboard", "wheel", "ladder"],
  noise: ["timer", "scoreboard", "wheel"],
  scoreboard: ["timer", "noise", "wheel", "quiz-cannon", "quiz-territory"],
  monopoly: ["quiz-territory", "quiz-cannon", "rail-rush", "coin-change", "dice"],
  "quiz-territory": ["quiz-cannon", "quiz-morris", "rail-rush", "monopoly", "scoreboard"],
  "quiz-cannon": ["quiz-territory", "quiz-morris", "quiz-quest", "rail-rush", "scoreboard"],
  "quiz-morris": ["quiz-territory", "quiz-cannon", "memory", "scoreboard"],
  "quiz-quest": ["rail-rush", "quiz-cannon", "ultimate-password", "monopoly"],
  "rail-rush": ["quiz-quest", "quiz-cannon", "quiz-territory", "ultimate-password"],
  "ultimate-password": ["quiz-quest", "rail-rush", "monopoly", "timer"],
};
