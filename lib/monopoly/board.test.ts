import { describe, expect, it } from "vitest";
import { BOARD, BOARD_SIZE } from "./board";
import { DEFAULT_SETTINGS, isProperty } from "./types";

describe("BOARD", () => {
  it("索引連續且與陣列位置一致", () => {
    BOARD.forEach((tile, i) => expect(tile.index).toBe(i));
  });

  it("恰有一個起點與一個監獄", () => {
    expect(BOARD.filter((t) => t.type === "start")).toHaveLength(1);
    expect(BOARD.filter((t) => t.type === "jail")).toHaveLength(1);
  });

  it("起點在 index 0", () => {
    expect(BOARD[0].type).toBe("start");
  });

  it("每個地產 toll 長度 = maxHouses + 2（空地＋房子＋旅館）且遞增", () => {
    BOARD.filter(isProperty).forEach((p) => {
      // 等級：0=空地、1..maxHouses=房子、最高一級=旅館
      expect(p.toll).toHaveLength(p.maxHouses + 2);
      for (let i = 1; i < p.toll.length; i++) {
        expect(p.toll[i]).toBeGreaterThan(p.toll[i - 1]);
      }
    });
  });

  it("最貴的過路費不超過起始金，不會一踩就出局", () => {
    const top = Math.max(...BOARD.filter(isProperty).flatMap((p) => p.toll));
    expect(top).toBeLessThan(DEFAULT_SETTINGS.startingMoney);
  });

  it("BOARD_SIZE 等於格子數", () => {
    expect(BOARD_SIZE).toBe(BOARD.length);
  });
});
