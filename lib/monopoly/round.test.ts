import { describe, expect, it } from "vitest";
import { resumeRound, sameRound } from "./round";
import { startGame } from "./rules";
import { DEFAULT_SETTINGS } from "./types";

const Q = [{ id: "q1", type: "boolean" as const, text: "x", answer: "是" }];
const players = [
  { name: "A", color: "#f00", character: "capybara" },
  { name: "B", color: "#00f", character: "quokka" },
];
const settings = { ...DEFAULT_SETTINGS, playerCount: 2 };
const game = startGame(settings, Q, players, 1000);

describe("遊戲中打開設定", () => {
  it("打開又關掉選項、只改名字不算改過", () => {
    expect(sameRound(game, { ...settings, ordered: false, bonuses: {} }, players, Q)).toBe(true);
    expect(sameRound(game, settings, [{ ...players[0], name: "新" }, players[1]], Q)).toBe(true);
    // 沒開差異化教學，難度沒有作用
    expect(sameRound(game, settings, [{ ...players[0], difficulty: "easy" }, players[1]], Q)).toBe(true);
  });

  it("規則、題目、差異化難度不同就要重新開始", () => {
    expect(sameRound(game, { ...settings, diceCount: 1 }, players, Q)).toBe(false);
    expect(sameRound(game, { ...settings, bonuses: { land: 100 } }, players, Q)).toBe(false);
    expect(sameRound(game, settings, players, [{ ...Q[0], text: "y" }])).toBe(false);
    const levelled = { ...settings, differentiated: true };
    const other = startGame(levelled, Q, players, 0);
    expect(sameRound(other, levelled, [{ ...players[0], difficulty: "easy" }, players[1]], Q)).toBe(false);
  });

  it("繼續時補回暫停的時間；名字照新的，空白留原本的，錢與位置不動", () => {
    const rich = { ...game, players: game.players.map((p) => ({ ...p, money: 77 })) };
    const next = resumeRound(rich, [{ ...players[0], name: "新" }, { ...players[1], name: " " }], 5000, 9000);
    expect(next.startedAt).toBe(5000);
    expect(next.players.map((p) => [p.name, p.money])).toEqual([["新", 77], ["B", 77]]);
    expect(resumeRound(rich, null, null, 9000)).toEqual(rich);
  });
});
