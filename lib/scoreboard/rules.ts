export const MIN_TEAMS = 2;
export const MAX_TEAMS = 40; // 也可以一人一格當點名計分用，所以放寬到 40
/** 兩隊 PK 用翻頁記分牌：一邊兩張數字頁，只翻得出 0 到 99 */
export const DUEL_MAX = 99;

/** 幾組以內用顏色分辨；再多就認不出哪個色是誰 */
const COLORED = 8;
/** 組色：設定頁的旗子與計分板組名旁的色塊同一套。不放黃色，黃色是領先 */
const TEAM_COLORS = ["#e2583a", "#4a86c9", "#57ad7b", "#8b6fc0", "#f2934a", "#3aa3a8", "#ea8fae", "#7a5a44"];

/** 旗子每組都有顏色；color 只在八組以內才有 */
export const flagColor = (index: number) => TEAM_COLORS[index % TEAM_COLORS.length];
export const teamColor = (index: number, count: number) => (count <= COLORED ? flagColor(index) : undefined);

/** 最多幾組同分還算「領先」；再多整片都是黃的，看不出重點 */
const MAX_LEADERS = 3;

/** 領先的是哪幾格。沒人得分、每組都同分、同分的太多時都不亮 */
export function leaders(scores: number[]): Set<number> {
  const top = Math.max(0, ...scores);
  const ahead = scores.flatMap((score, i) => (top > 0 && score === top ? [i] : []));
  return new Set(ahead.length <= MAX_LEADERS && ahead.length < scores.length ? ahead : []);
}

/** 分數的字級照最長的那個算，全部的格子一樣大；不到兩位數照兩位數留 */
export const digits = (scores: number[]) => Math.max(2, ...scores.map((s) => String(s).length));
