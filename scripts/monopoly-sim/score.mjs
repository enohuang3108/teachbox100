// 「有趣」的定義：每個指標一個目標範圍，超出範圍才扣分。改範圍就會改變推薦的數字。
const g = "greedy";
const time = (minutes) => ({ endCondition: { type: "time", minutes } });
/** 每組數字都放進這些課堂情境 */
export const SCENES = {
  mix: { acc: [0.9, 0.7, 0.7, 0.5] },
  never: { strategy: ["never", g, g, g] },
  smart: { strategy: ["smart", g, g, g] },
  never20: { players: 20, strategy: ["never", ...Array(19).fill(g)] },
  never20min: { strategy: ["never", g, g, g], settings: time(20) },
  ten: { players: 10 },
};
export const expand = (v, extra = {}) => Object.values(SCENES).map((s) => ({ ...v, ...s, ...extra, settings: { ...v.settings, ...s.settings } }));
export const KEYS = Object.keys(SCENES);
export const GOALS = {
  答對九成的勝率: [(r) => r.mix.wins[0], 0.35, 0.45, 0.05],
  答對五成的勝率: [(r) => r.mix.wins[3], 0.1, 0.2, 0.05],
  都不買的勝率4人: [(r) => r.never.wins[0], 0.08, 0.2, 0.05],
  都不買的勝率20人: [(r) => r.never20.wins[0], 0.01, 0.045, 0.01],
  都不買的勝率20分鐘: [(r) => r.never20min.wins[0], 0.08, 0.25, 0.07],
  會算的勝率: [(r) => r.smart.wins[0], 0.25, 0.33, 0.05],
  半場領先者獲勝: [(r) => r.mix.leadHalf, 0.4, 0.5, 0.05],
  七五成領先者獲勝: [(r) => r.mix.lead75, 0.5, 0.65, 0.05],
  破產的人4人局: [(r) => r.mix.bankruptPlayers, 0.02, 0.06, 0.02],
  有人破產的局4人局: [(r) => r.mix.bankruptGames, 0.12, 0.18, 0.05],
  破產的人10人局: [(r) => r.ten.bankruptPlayers, 0, 0.02, 0.01],
  首次破產時點: [(r) => r.mix.firstOut, 0.6, 1, 0.1],
  冠亞軍差距: [(r) => r.mix.gap, 0.08, 0.23, 0.05],
  平均過路費占起始金: [(r) => r.mix.tollAvg / (r.start ?? 8000), 0.06, 0.13, 0.02],
};
export function score(r) {
  let total = 0;
  for (const [f, lo, hi, unit] of Object.values(GOALS)) { const v = f(r), d = Math.max(0, lo - v, v - hi) / unit; total += d * d; }
  return total;
}
