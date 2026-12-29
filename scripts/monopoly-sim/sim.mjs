// 大富翁數值模擬的核心：直接驅動 lib/monopoly/rules.ts 打完整局並量指標，不重寫規則。
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mulberry } from "./rng.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
registerHooks({
  resolve(spec, ctx, next) {
    let url = spec.startsWith("@/") ? pathToFileURL(ROOT + spec.slice(2)).href
      : spec.startsWith(".") && ctx.parentURL ? new URL(spec, ctx.parentURL).href : null;
    if (url && !existsSync(fileURLToPath(url)) && existsSync(fileURLToPath(url + ".ts"))) url += ".ts";
    return next(url ?? spec, ctx);
  },
});
const R = await import("../../lib/monopoly/rules.ts");
const { BOARD } = await import("../../lib/monopoly/board.ts");
const { CHANCE_CARDS, FATE_CARDS } = await import("../../lib/monopoly/cards.ts");
const { DEFAULT_SETTINGS, buildCostFor, lateStartStep, lengthBonus } = await import("../../lib/monopoly/types.ts");

const CARDS = [...CHANCE_CARDS, ...FATE_CARDS];
const ORIGINAL = structuredClone({ board: BOARD, cards: CARDS });
const QUESTIONS = [{ id: "q", type: "boolean", text: "q", answer: "對" }];

/** 每個動作的秒數。動畫取自 MonopolyGame.tsx；人的反應時間是假設，think 另外掃 */
const T = { banner: 2.3, press: 3, dice: 2, step: 0.24, cutscene: 2.5, confirm: 4, card: 5, explain: 4 };

const round10 = (n) => Math.round(n / 10) * 10;
/** 只改記憶體裡的數字；倍率都相對現行值。toll 可給單一倍率或四級各自的倍率 */
export function applyEcon({ price = 1, toll = 1, build = 1, fine = 1, prize = 1, tiers } = {}) {
  const t = Array.isArray(toll) ? toll : [toll, toll, toll, toll];
  BOARD.forEach((tile, i) => {
    const o = ORIGINAL.board[i];
    if (o.type !== "property") return;
    tile.price = round10(o.price * price);
    tile.toll = o.toll.map((v, k) => round10(v * t[k]));
    // tiers：直接給 [經濟地, 中價地, 蛋黃地] 相對新地價的過路費倍率，分級照現行地價
    if (tiers) tile.toll = tiers[o.price <= 700 ? 0 : o.price <= 1200 ? 1 : 2].map((k) => round10(tile.price * k));
    tile.houseCost = round10(o.houseCost * build);
    tile.hotelCost = round10(o.hotelCost * build);
  });
  const m = (n) => round10(n * (n < 0 ? fine : prize));
  CARDS.forEach((c, i) => {
    const e = structuredClone(ORIGINAL.cards[i].effect);
    if (e.kind === "money") e.amount = m(e.amount);
    if (e.kind === "diceReward") e.perPip = m(e.perPip);
    if (e.kind === "quiz") {
      e.reward = m(e.reward);
      if (e.onWrong.kind === "money") e.onWrong.amount = round10(e.onWrong.amount * fine);
    }
    c.effect = e;
  });
}

// 買不買。greedy：買得起就買；never：都不買；reserve：留兩千；smart：估剩下的回合收不收得回來
function wants(strategy, s, pa, left) {
  const p = s.players[s.currentPlayerIndex], tile = BOARD[pa.tileIndex];
  const level = p.houses[tile.index] ?? 0, buy = pa.kind === "confirmBuy";
  const cost = buy ? tile.price : buildCostFor(tile, level);
  if (p.money < cost || strategy === "never") return false;
  if (strategy === "reserve") return p.money - cost >= 2000;
  if (strategy === "smart") {
    const visits = left * ((s.players.filter((x) => !x.bankrupt).length - 1) / s.players.length) * 0.034;
    const gain = buy ? tile.toll[0] : tile.toll[level + 1] - tile.toll[level];
    return visits * gain > cost;
  }
  return true;
}

export function play(cfg, seed) {
  const rng = mulberry(seed), n = cfg.players ?? 4;
  const acc = Array.from({ length: n }, (_, i) => cfg.acc?.[i % cfg.acc.length] ?? 0.7);
  const strat = Array.from({ length: n }, (_, i) => cfg.strategy?.[i % cfg.strategy.length] ?? "greedy");
  const settings = { ...DEFAULT_SETTINGS, playerCount: n, ...cfg.settings };
  // 沒指定加分就照遊戲：依局長自動給
  settings.bonuses = cfg.settings?.bonuses ?? lengthBonus(settings.endCondition, n);
  const think = cfg.think ?? 12, maxTurns = cfg.maxTurns ?? 4000;
  let s = R.startGame(settings, QUESTIONS, Array.from({ length: n }, (_, i) => ({ name: `${i}`, color: "", character: "" })), 0);
  // fullRound：試算「結束條件達成後把這一輪走完才結算」
  const NEVER = { type: "time", minutes: 1e9 };
  let clock = 0, turns = 0, seen = 0;
  const flow = { start: 0, cardIn: 0, cardOut: 0, buy: 0, build: 0, toll: 0 };
  const kinds = { question: 0, toll: 0, card: 0, skip: 0, nothing: 0 };
  const snaps = [], tolls = [], bankruptAt = [], turnsBy = Array(n).fill(0);
  let buyTries = 0, buyPoor = 0;
  const now = () => clock * 1000;
  while (s.phase === "playing" && turns < maxTurns) {
    const who = s.currentPlayerIndex, before = s.players.map((p) => p.bankrupt);
    const did = new Set();
    if (cfg.fullRound) {
      const last = who === s.players.findLastIndex((p) => !p.bankrupt);
      s = { ...s, settings: { ...s.settings, endCondition: last ? settings.endCondition : NEVER } };
    }
    clock += T.banner + T.press;
    s = R.takeTurn(s, rng, now());
    if (s.phase === "playing" || s.lastRoll) { turns++; turnsBy[who]++; }
    if (s.lastRoll) clock += T.dice + T.step * (1 + s.lastRoll.reduce((a, b) => a + b, 0));
    while (s.pendingAction) {
      const pa = s.pendingAction, right = () => rng() < acc[who];
      switch (pa.kind) {
        case "buyQuestion": case "buildQuestion":
          did.add("question"); clock += think + T.explain; s = R.answerQuestion(s, right(), now()); break;
        case "confirmBuy": case "confirmBuild": {
          clock += T.confirm;
          const tile = BOARD[pa.tileIndex];
          const cost = pa.kind === "confirmBuy" ? tile.price : buildCostFor(tile, s.players[who].houses[tile.index] ?? 0);
          buyTries++; if (s.players[who].money < cost) buyPoor++;
          const left = settings.endCondition.type === "time" ? ((settings.endCondition.minutes * 60 - clock) / (clock / turns)) : 60;
          s = R.confirmPurchase(s, wants(strat[who], s, pa, left), now()); break;
        }
        case "drawCard": did.add("card"); clock += T.card; s = R.drawAndApplyCard(s, rng, now()); break;
        case "cardDice": clock += T.press + T.dice; s = R.resolveCardDice(R.rollCardDice(s, rng), rng, now()); break;
        case "cardQuiz": did.add("question"); clock += think + T.explain; s = R.answerCardQuiz(s, right(), now()); break;
        case "passStartQuestion": {
          did.add("question"); clock += think + T.explain + T.cutscene;
          const ok = right(); flow.start += ok ? pa.rewardRight : pa.rewardWrong;
          s = R.answerPassStart(s, ok, rng, now()); break;
        }
      }
    }
    for (const e of s.cutsceneEvents ?? []) {
      if (e.seq <= seen) continue;
      seen = e.seq; clock += T.cutscene;
      if (e.kind === "toll") { flow.toll += e.amount; tolls.push(e.amount); did.add("toll"); }
      else if (e.kind === "buy") flow.buy += e.amount;
      else if (e.kind === "build") flow.build += e.amount;
      else if (e.kind === "passStart") flow.start += e.amount;
      else if (e.kind === "card") flow[e.amount < 0 ? "cardOut" : "cardIn"] += Math.abs(e.amount);
      else if (e.kind === "skip") did.add("skip");
    }
    s.players.forEach((p, i) => { if (p.bankrupt && !before[i]) bankruptAt.push(turns); });
    const k = ["toll", "question", "card", "skip"].find((x) => did.has(x)) ?? "nothing";
    kinds[k]++;
    if (turns % n === 0) snaps.push(scores(s, cfg.assetWeight).reduce((o, r) => ((o[+r.player.id.slice(1)] = r.total), o), []));
  }
  if (cfg.late === false) s = { ...s, timeUp: false }; // 試算沒有晚出發補償
  const rows = scores(s, cfg.assetWeight), id = (r) => +r.player.id.slice(1);
  const winner = id(rows[0]);
  const leader = (a) => a.indexOf(Math.max(...a));
  const leads = snaps.map(leader);
  const at = (f) => snaps[Math.min(snaps.length - 1, Math.floor(snaps.length * f))];
  const rankOf = (a, i) => a.filter((v) => v > a[i]).length;
  let changes = 0; for (let i = 1; i < leads.length; i++) if (leads[i] !== leads[i - 1]) changes++;
  const hi = at(0.5);
  return {
    winner, turns, ended: s.phase === "gameover", minutes: clock / 60, turnsBy, flow, kinds, tolls,
    leadHalf: +(leader(hi) === winner), lead75: +(leader(at(0.75)) === winner),
    lastHalfTop2: +(rankOf(finalTotals(rows), hi.indexOf(Math.min(...hi))) < n / 2), changes,
    bankrupt: s.players.filter((p) => p.bankrupt).length, bankruptAt: bankruptAt.map((t) => t / turns),
    gap: rows[0].total ? (rows[0].total - rows[1].total) / rows[0].total : 0,
    lateStep: s.timeUp ? lateStartStep(settings.endCondition, n) : 0,
    totals: finalTotals(rows), alive: s.players.map((p) => !p.bankrupt), poor: buyTries ? buyPoor / buyTries : 0,
    owned: s.players.reduce((a, p) => a + p.ownedTiles.length, 0) / 22,
    built: s.players.reduce((a, p) => a + Object.values(p.houses).reduce((x, y) => x + y, 0), 0),
  };
}
/** 結算總分；assetWeight 是試算「地產折現計入總分」用的，現行規則是 0 */
function scores(s, weight = 0) {
  const { rows } = R.settle(s);
  if (!weight) return rows;
  return rows.map((r) => ({ ...r, total: r.total + weight * R.assetValue(s, r.player) })).sort((a, b) => b.total - a.total);
}
const finalTotals = (rows) => rows.reduce((o, r) => ((o[+r.player.id.slice(1)] = r.total), o), []);

const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
/** 一組設定跑 games 局，回傳平均指標 */
export function run(cfg, games = cfg.games ?? 2000) {
  applyEcon(cfg.econ);
  const g = Array.from({ length: games }, (_, i) => play(cfg, 1000003 * (i + 1) + (cfg.seed ?? 0)));
  applyEcon();
  const n = cfg.players ?? 4, m = (f) => mean(g.map(f)), T_ = m((x) => x.turns);
  const wins = Array(n).fill(0); g.forEach((x) => wins[x.winner]++);
  const share = (k) => m((x) => x.kinds[k] / x.turns), per = (k) => m((x) => x.flow[k]) / n;
  const allTolls = g.flatMap((x) => x.tolls), out = g.filter((x) => x.bankruptAt.length);
  // seatSteps：結算時每晚一位多加 step，同一批局直接重算各座次勝率
  const seatWins = cfg.seatSteps?.map((step) => {
    const w = Array(n).fill(0);
    for (const x of g) { const t = x.totals.map((v, i) => (x.alive[i] ? v + (step - x.lateStep) * i : v)); w[t.indexOf(Math.max(...t))]++; }
    return w.map((v) => v / games);
  });
  return {
    seatWins, winners: g.map((x) => x.winner),
    name: cfg.name, games, turnsEach: T_ / n, minutes: m((x) => x.minutes), unfinished: 1 - m((x) => +x.ended),
    wins: wins.map((w) => w / games), leadHalf: m((x) => x.leadHalf), lead75: m((x) => x.lead75), lastHalfTop2: m((x) => x.lastHalfTop2),
    changes: m((x) => x.changes), bankruptPlayers: m((x) => x.bankrupt / n), bankruptGames: out.length / games,
    firstOut: mean(out.map((x) => x.bankruptAt[0])), gap: m((x) => x.gap), poor: m((x) => x.poor), owned: m((x) => x.owned), built: m((x) => x.built),
    kinds: { question: share("question"), toll: share("toll"), card: share("card"), skip: share("skip"), nothing: share("nothing") },
    tollAvg: mean(allTolls), tolls: allTolls.length / games / n, final: m((x) => mean(x.totals)),
    flow: { start: per("start"), cardIn: per("cardIn"), cardOut: per("cardOut"), buy: per("buy"), build: per("build"), toll: per("toll") },
  };
}
