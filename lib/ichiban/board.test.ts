import { describe, expect, it } from "vitest";
import { BOARD_MAX, boardLayout, boardPlaces, TICKET } from "./board";

describe("一番賞攤子排版", () => {
  it.each([1, 2, 7, 30, 80, 120])("%i 張都放得進板面、互不重疊", (count) => {
    const { scale, spots } = boardLayout(count, 8.4, 6.9);
    const w = TICKET.w * scale;
    const h = TICKET.h * scale;
    expect(spots).toHaveLength(count);
    spots.forEach((a, i) => {
      expect(Math.abs(a.x) + w / 2).toBeLessThanOrEqual(4.2);
      expect(Math.abs(a.y) + h / 2).toBeLessThanOrEqual(3.45);
      for (const b of spots.slice(i + 1)) expect(Math.abs(a.x - b.x) >= w || Math.abs(a.y - b.y) >= h).toBe(true);
    });
  });

  it("抽走的格子空著；超過板子放得下的張數就往前補滿", () => {
    expect(boardPlaces(4, [0, 2, 3])).toEqual([0, 2, 3]);
    const many = Array.from({ length: 199 }, (_, i) => i + 1);
    expect(boardPlaces(200, many)).toEqual(Array.from({ length: BOARD_MAX }, (_, i) => i));
  });
});
