// node scripts/monopoly-sim/search.mjs [組數]：以現行數字為 1 倍，隨機找更好的倍率，前幾名換一批種子重跑一次，避免挑到運氣好的。
import { runAll } from "./pool.mjs";
import { expand, GOALS, KEYS, score } from "./score.mjs";
import { mulberry } from "./rng.mjs";
const count = +(process.argv[2] ?? 500), rnd = mulberry(7), pick = (a) => a[Math.floor(rnd() * a.length)];
const cands = Array.from({ length: count }, () => {
  const startingMoney = pick([6000, 8000, 10000]), wrong = pick([1000, 1500, 2000]);
  const t = () => pick([0.6, 0.8, 1, 1.2, 1.4]);
  return {
    econ: { price: pick([0.8, 1, 1.2, 1.5]), build: pick([0.8, 1, 1.2, 1.5]), toll: [t(), t(), t(), t()], fine: pick([0.5, 0.75, 1, 1.25]), prize: pick([0.5, 0.75, 1]) },
    settings: { startingMoney, passStartBonus: wrong, passStartQuizBonus: wrong + pick([500, 1000, 1500]) },
  };
  // 每蓋一級，過路費都要更貴（現行最接近的一級：0.9 → 1.5 → 2.4 → 3.6）
}).filter(({ econ: { toll: t } }) => 0.9 * t[0] < 1.5 * t[1] && 1.4 * t[1] < 2.3 * t[2] && 2.3 * t[2] < 3.5 * t[3]);
async function evaluate(list, games, seed) {
  const out = await runAll(list.flatMap((v) => expand(v, { seed })), games);
  return list.map((v, i) => { const r = Object.fromEntries(KEYS.map((k, j) => [k, out[i * KEYS.length + j]])); r.start = v.settings.startingMoney; return { v, r, s: score(r) }; }).sort((a, b) => a.s - b.s);
}
const first = await evaluate(cands, 400, 0);
console.log("有效組數", cands.length);
const best = await evaluate(first.slice(0, 40).map((x) => x.v), 3000, 777);
for (const { v, r, s } of best.slice(0, 12)) console.log(s.toFixed(2), JSON.stringify(v), Object.values(GOALS).map(([f]) => (f(r) * 100).toFixed(1)).join(" "));
const top = best.slice(0, 12).map((x) => x.v);
const avg = (f) => (top.reduce((a, v) => a + f(v), 0) / top.length).toFixed(2);
console.log("前 12 名平均 price", avg((v) => v.econ.price), "build", avg((v) => v.econ.build), "toll", [0, 1, 2, 3].map((k) => avg((v) => v.econ.toll[k])).join("/"), "fine", avg((v) => v.econ.fine), "prize", avg((v) => v.econ.prize), "start", avg((v) => v.settings.startingMoney), "wrong", avg((v) => v.settings.passStartBonus), "right", avg((v) => v.settings.passStartQuizBonus));
