import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { quatAxisAngle, quatMul, type Quat } from "@/lib/gl/quat";
import { facing, samplePose, topFace } from "./dice-math";
import { createThrow, nextThrow, type DiceMotion } from "./dice-throw";

const motion = JSON.parse(readFileSync("public/3d_model/monopoly-dice-throws.json", "utf8")) as DiceMotion;
const FACES = [1, 2, 3, 4, 5, 6];

describe("骰子落定結果", () => {
  it("兩種落定方向的六個結果，朝上點數都等於遊戲點數", () => {
    for (const landing of [[0, 0, 0, 1] as Quat, quatAxisAngle([1, 0, 0], Math.PI / 2)])
      for (const value of FACES) expect(topFace(quatMul(landing, facing(value, landing)))).toBe(value);
  });

  it("每一種丟法、每個點數，不管從哪裡拋起來，都平躺在桌上、指定的面朝上", () => {
    for (const count of [1, 2]) {
      const rest = createThrow(motion, 0, FACES.slice(0, count)).at(1e4);
      motion.throws[count].forEach((_, kind) => {
        for (const value of FACES) {
          const values = [value, 7 - value].slice(0, count), toss = createThrow(motion, kind, values, rest);
          toss.at(toss.ms).forEach(({ p, q }, i) => { expect(topFace(q)).toBe(values[i]); expect(p[1]).toBeCloseTo(0.5, 1); });
        }
      });
    }
  });
});

it("從上一次躺著的地方拋起來，不會跳一下", () => {
  const rest = createThrow(motion, 3, [2, 5]).at(1e4), first = createThrow(motion, 6, [6, 1], rest).at(0);
  first.forEach(({ p, q }, i) => {
    p.forEach((v, k) => expect(v).toBeCloseTo(rest[i].p[k], 5));
    expect(Math.abs(q.reduce((s, v, k) => s + v * rest[i].q[k], 0))).toBeCloseTo(1, 2);
  });
});

it("從躺著的地方直接飛出去：水平一路等速到落地，不會先滑到別處再拋", () => {
  for (const count of [1, 2]) {
    motion.throws[count].forEach((_, from) => {
      const rest = createThrow(motion, from, FACES.slice(0, count)).at(1e4);
      motion.throws[count].forEach(({ hit }, kind) => {
        const toss = createThrow(motion, kind, FACES.slice(0, count), rest), early = toss.at(100), half = toss.at(200);
        toss.at(0).forEach(({ p }, i) => [0, 2].forEach((k) => {
          expect(Math.abs(half[i].p[k] - early[i].p[k] - (early[i].p[k] - p[k]))).toBeLessThan(0.1);
        }));
        expect(hit).toBeGreaterThan(200);
      });
    });
  }
});

it("不連續兩次同一種丟法，每一種都輪得到", () => {
  const total = motion.throws[2].length;
  for (let before = 0; before < total; before++) {
    const seen = new Set(Array.from({ length: total * 10 }, (_, i) => nextThrow(motion, 2, before, () => i / (total * 10))));
    expect(seen.has(before)).toBe(false);
    expect(seen.size).toBe(total - 1);
  }
});

it("動畫時鐘在起點之前或終點之後，仍保持有效的骰子姿態", () => {
  const track = [[0, 1, 0, 0, 0, 0, 1], [2, 1, 0, 0, 0, 0, 1]];
  expect(samplePose(track, -0.1).position).toEqual([0, 1, 0]);
  expect(samplePose(track, 10).position).toEqual([2, 1, 0]);
  expect(samplePose(track, 0.5).position).toEqual([1, 1, 0]);
});
