// node scripts/monopoly-sim/compare.mjs：舊版與現行數字的指標對照。想試別的數字就改 VERSIONS。
import { runAll } from "./pool.mjs";
import { expand, GOALS, KEYS } from "./score.mjs";
const VERSIONS = {
  // 2026-12-29 以前：地價貴一倍、過路費與罰款低、過起點拿較多，短局沒有自動加分、沒有晚出發補償
  舊版: { late: false, econ: { fine: 2 / 3, price: 2, build: 2, tiers: [[0.15, 0.4, 0.75, 1.2], [0.12, 0.4, 0.78, 1.3], [0.1, 0.35, 0.75, 1.3]] }, settings: { bonuses: {}, passStartBonus: 2000, passStartQuizBonus: 3000 } },
  現行: {},
};
const names = Object.keys(VERSIONS), out = await runAll(Object.values(VERSIONS).flatMap((v) => expand(v, { seed: 31337 })), 5000);
const results = names.map((_, i) => Object.fromEntries(KEYS.map((k, j) => [k, out[i * KEYS.length + j]])));
console.table(Object.fromEntries(Object.entries(GOALS).map(([k, [f, lo, hi]]) => [k, { ...Object.fromEntries(names.map((n, i) => [n, `${(f(results[i]) * 100).toFixed(1)}%`])), 目標: `${lo * 100}–${hi * 100}%` }])));
