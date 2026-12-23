import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ROLL_MS } from "@/lib/dice/game";
import { rotate } from "@/lib/gl/quat";
import { topFace } from "@/lib/monopoly/dice-math";
import { createTray, FACE_UP } from "./dice-tray";

const { sets } = JSON.parse(readFileSync("public/3d_model/dice-throws.json", "utf8"));
const faces = ["一", "二", "三", "四", "五", "六"];

describe("骰子托盤", () => {
  it.each([1, 2, 3, 4, 5, 6])("%i 顆：落定時朝上的就是擲出的點數，文字正對鏡頭", (count) => {
    const values = [6, 1, 3, 5, 2, 4].slice(0, count);
    for (const mode of ["number", "text"] as const) for (const loaded of [true, false]) {
      const tray = createTray(); if (loaded) tray.load(sets);
      tray.set({ count, mode, faces, roll: null }, false, 0);
      tray.set({ count, mode, faces, roll: { id: 1, values } }, false, 0);
      expect(tray.step(10)).toBe(loaded);
      if (loaded) { tray.step(ROLL_MS / 2); expect(tray.step(ROLL_MS)).toBe(true); expect(tray.step(ROLL_MS + 16)).toBe(false); }
      values.forEach((v, i) => {
        const { q } = tray.poses[i];
        expect(topFace(q)).toBe(v);
        if (mode === "text") { const up = rotate(FACE_UP[v - 1], q); expect(up[0]).toBeCloseTo(0, 3); expect(up[2]).toBeCloseTo(-1, 3); }
      });
    }
  });

  it("正在滾的時候同一次擲骰再送一次不會重來", () => {
    const tray = createTray(); tray.load(sets);
    const view = { count: 2, mode: "number" as const, faces, roll: { id: 7, values: [4, 4] } };
    tray.set({ ...view, roll: null }, false, 0);
    expect(tray.set(view, false, 100)).toBe(true);
    expect(tray.set(view, false, 400)).toBe(false);
  });
});
