import { describe, expect, it } from "vitest";
import { homeFilters } from "@/app/home.config";
import { ANY, canPick, matching, pick } from "./home-filter";

const count = (picks: Partial<typeof ANY>) => matching({ ...ANY, ...picks }).size;

describe("找教具的篩選", () => {
  it("不限就是全部，三組可以一起選", () => {
    expect(count({})).toBe(24);
    expect(count({ kind: "tools" })).toBe(8);
    expect([...matching({ ...ANY, kind: "games", players: "solo" })].sort()).toEqual(["memory", "quiz-quest", "rail-rush"]);
    expect([...matching({ ...ANY, players: "many", play: "team" })].sort()).toEqual(["quiz-quest", "rail-rush", "ultimate-password"]);
  });

  it("湊起來找不找得到東西", () => {
    expect(canPick({ ...ANY, kind: "tools" }, "players", "solo")).toBe(false);
    expect(canPick({ ...ANY, kind: "teaching" }, "play", "race")).toBe(false);
    expect(canPick({ ...ANY, players: "duel" }, "play", "team")).toBe(false);
    expect(canPick({ ...ANY, players: "duel" }, "play", "race")).toBe(true);
  });

  it("改選到湊不出東西的標籤，只有衝突的那一組讓開", () => {
    expect(pick({ kind: "games", players: "solo", play: null }, "play", "race")).toEqual({ kind: "games", players: null, play: "race" });
    expect(pick({ kind: "games", players: "solo", play: "team" }, "kind", "teaching")).toEqual({ kind: "teaching", players: "solo", play: null });
    expect(pick({ kind: "games", players: "many", play: "team" }, "play", null)).toEqual({ kind: "games", players: "many", play: null });
  });

  it("從任何選法按任何標籤，都選得到那個標籤，也都找得到東西", () => {
    const values = homeFilters.map(({ options }) => [null, ...options.map(({ value }) => value)]);
    for (const kind of values[0]) for (const players of values[1]) for (const play of values[2]) {
      const from = { kind, players, play };
      if (matching(from).size === 0) continue;
      for (const { key, options } of homeFilters) for (const { value } of options) {
        const next = pick(from, key, value);
        expect(next[key]).toBe(value);
        expect(matching(next).size, JSON.stringify([from, next])).toBeGreaterThan(0);
        if (canPick(from, key, value)) expect(next).toEqual({ ...from, [key]: value });
      }
    }
  });

  it("每個標籤自己選都找得到東西", () => {
    for (const { key, options } of homeFilters) for (const { value } of options) expect(canPick(ANY, key, value), `${key} ${value}`).toBe(true);
  });
});
