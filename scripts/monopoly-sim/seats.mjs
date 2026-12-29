// node scripts/monopoly-sim/seats.mjs：先手優勢，以及結算時「每晚一位多加多少」才拉平。
import { runAll } from "./pool.mjs";
const T = (m) => ({ type: "time", minutes: m }), L = (c) => ({ type: "laps", count: c }), G = { type: "moneyGoal", amount: 20000 };
const seatSteps = [0, 50, 100, 150, 200, 250, 300, 400, 500, 600, 800, 1000, 1200, 1500];
const scenes = [2, 3, 4, 6, 8, 10, 15, 20].flatMap((n) => [T(20), T(30), T(40), T(60), L(3), L(5), G].map((e) => [n, e]));
const out = await runAll(scenes.map(([players, endCondition]) => ({ players, settings: { endCondition }, seed: 77, seatSteps })), 2500);
const p = (x) => (x * 100).toFixed(1), sum = (a) => a.reduce((x, y) => x + y, 0);
console.log("每格：首位/末位/前半 勝率%\n人數 結束\t公平\t現行\t" + seatSteps.join("\t"));
scenes.forEach(([n, e], s) => console.log(`${n} ${e.type}${e.minutes ?? e.count ?? ""}\t${p(1 / n)}\t` +
  [out[s].wins, ...out[s].seatWins].map((w) => [w[0], w[n - 1], sum(w.slice(0, Math.floor(n / 2)))].map((x) => Math.round(x * 100)).join("/")).join("\t")));
