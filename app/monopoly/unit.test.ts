import { beforeEach, describe, expect, it, vi } from "vitest";
import { UNIT_CHARS } from "@/components/templates/generated/unit-font";
import { playPose, tourAt, advance, slot } from "@/components/monopoly/layout";
import { GLYPHS } from "@/components/monopoly/tile-face";
import { firstBoard } from "@/components/monopoly-lite/unit";

const save = (state: unknown) => vi.stubGlobal("localStorage", { getItem: () => (state === undefined ? null : JSON.stringify({ state })) });

describe("大富翁（自己的引擎）", () => {
  beforeEach(() => vi.unstubAllGlobals());

  // 英數標點一定在小字型裡，UNIT_CHARS 只列其餘的
  it("worker 只有小字型：格子上的字都要在裡面", () => {
    const chars = new Set<string>(UNIT_CHARS);
    expect([...new Set(GLYPHS)].filter((c) => c > "~" && !chars.has(c))).toEqual([]);
  });

  it("沒有存檔：四個預設玩家站在起點，鏡頭繞島", () => {
    save(undefined);
    const { phase, players } = firstBoard();
    expect(phase).toBe("setup");
    expect(players.map((p) => p.position)).toEqual([0, 0, 0, 0]);
    expect(new Set(players.map((p) => p.color)).size).toBe(4);
  });

  it("存檔壞掉或讀不到：照沒有存檔畫", () => {
    vi.stubGlobal("localStorage", { getItem: () => "{" });
    expect(firstBoard().players).toHaveLength(4);
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); } });
    expect(firstBoard().phase).toBe("setup");
  });

  it("進行中的局：第一格就畫棋子現在的位置與土地", () => {
    const player = { id: "p0", name: "小明", money: 1, color: "#f43f5e", character: "panda", position: 7, ownedTiles: [1], houses: { 1: 2 }, bankrupt: false };
    save({ game: { phase: "playing", players: [player] } });
    const first = firstBoard();
    expect(first.phase).toBe("playing");
    expect(first.players[0]).toMatchObject({ position: 7, ownedTiles: [1], houses: { 1: 2 } });
    expect(first.players[0]).not.toHaveProperty("name"); // 送給 worker 的只有畫棋盤要用的
    save({ game: { phase: "gameover", players: [player] } });
    expect(firstBoard().phase).toBe("over");
  });
});

describe("大富翁的鏡頭與站位（兩版共用）", () => {
  it("繞島走完一圈會接回起點，不會停住", () => {
    let u = 0, turns = 0;
    for (let i = 0; i < 6000 && !turns; i++) { const next = advance(u, 0.05); expect(next).not.toBe(u); if (next < u) turns++; u = next; }
    expect(turns).toBe(1);
    expect(tourAt(0).f).toEqual(tourAt(11).f);
  });

  it("直拿手機：棋盤轉 90 度比不轉近", () => {
    const frame = { width: 390, height: 844, free: { top: 104, right: 4, bottom: 4, left: 4 } };
    expect(playPose(frame, true, -Math.PI / 2).d).toBeLessThan(playPose(frame, false, 0).d);
  });

  it("同一格的棋子各站各的", () => {
    const at = Array.from({ length: 8 }, (_, i) => slot(i, 8, true));
    expect(new Set(at.map((p) => `${p.x.toFixed(3)},${p.z.toFixed(3)}`)).size).toBe(8);
  });
});
