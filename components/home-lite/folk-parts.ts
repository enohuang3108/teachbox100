// 首頁那種小人的零件，在 worker 裡做：形狀照 components/home/islands/folk.js 的 PARTS（改那邊要一起改這裡）。
import { identity, multiply, type M4, type V3 } from "@/lib/gl/math";
import { quatFromEuler } from "@/lib/gl/obj";
import type { Geo } from "@/lib/gl/renderer";
import { cylinderShape, latheShape, sphereShape, torusShape } from "@/lib/gl/shapes";
import { at, soup } from "@/lib/gl/soup";
import { linear } from "@/lib/gl/toon-color";

const PI = Math.PI, WHITE: V3 = [1, 1, 1], DARK = linear("#3f2e28"), BLACK = linear("#1f1714"), NOSE = linear("#ee7a5c");
const times = (a: M4, b: M4) => multiply(identity(), a, b) as M4;
type Put = (shape: ArrayLike<number>, color: V3, m?: M4) => void;
const ball = (r: number, seg = 12) => sphereShape(r, seg, Math.round(seg * 0.75));
const turned = (p: V3, r: V3) => at(p, quatFromEuler(r));
/** 圓頭的桿子：上端在原點、往下長 */
const limb = (put: Put, r0: number, r1: number, h: number, c: V3) => { put(cylinderShape(r0, r1, h, 8), c, at([0, -h / 2, 0])); put(sphereShape(r0, 8, 6), c); put(sphereShape(r1, 8, 6), c, at([0, -h, 0])); };
const lathe = (put: Put, points: [number, number][], c: V3) => put(latheShape(points, 28), c, at([0, 0, 0], undefined, [0.86, 1, 1]));

/** 臉都朝 +x。c 是每一個人自己的顏色，腳、褲子、臉固定 */
const PARTS = {
  leg: (put: Put) => limb(put, 0.13, 0.11, 1, DARK),
  hips: (put: Put) => lathe(put, [[0, 0.66], [0.4, 0.68], [0.64, 0.86], [0.74, 1.1], [0, 1.2]], DARK),
  coat: (put: Put, c: V3) => lathe(put, [[0, 0.98], [0.72, 1], [0.84, 1.16], [0.86, 1.4], [0.78, 1.76], [0.62, 2.12], [0.4, 2.36], [0, 2.46]], c),
  scarf: (put: Put, c: V3) => put(torusShape(0.33, 0.15, 8, 18), c, turned([0, 2.4, 0], [PI / 2, 0, 0])),
  head: (put: Put, c: V3) => put(ball(0.5, 24), c, at([0, 2.84, 0], undefined, [0.96, 1.04, 1])),
  cap: (put: Put, c: V3) => { put(sphereShape(0.54, 24, 10, 0.46), c, turned([-0.02, 2.87, 0], [0, 0, 0.28])); put(ball(0.13), c, at([-0.16, 3.44, 0])); },
  face: (put: Put) => {
    put(ball(0.13), NOSE, at([0.5, 2.78, 0])); put(ball(0.07), BLACK, at([0.43, 2.6, 0], undefined, [0.7, 0.55, 1.5]));
    for (const z of [-0.21, 0.21]) put(ball(0.065), BLACK, at([0.45, 2.86, z]));
  },
  arm: (put: Put, c: V3) => limb(put, 0.17, 0.15, 1.05, c),
  hand: (put: Put, c: V3) => put(ball(0.15), c, at([0, -1.17, 0])),
};

/** 每種零件各一個形狀，自己的顏色留白，由重複擺放時的顏色決定 */
export const partGeos = (): Record<string, Geo> => Object.fromEntries(Object.entries(PARTS).map(([name, make]) => { const s = soup(); make((shape, c, m) => s.add(shape, c, m), WHITE); return [name, s.geo()]; }));

/** 舉手逃跑的小人：一整個人併成一塊、臉朝 +z（folk.js 的 runaway） */
export function runawayGeo(coat: string): Geo {
  const s = soup(), whole = at([0, 0, 0], quatFromEuler([0, -PI / 2, 0]), [0.95, 0.95, 0.95]), dye = linear(coat);
  const put = (m: M4): Put => (shape, c, local) => s.add(shape, c, local ? times(m, local) : m);
  const body = put(whole);
  PARTS.hips(body); PARTS.coat(body, dye); PARTS.scarf(body, linear("#fdefd2")); PARTS.head(body, linear("#e2aa84")); PARTS.cap(body, linear("#4a3028")); PARTS.face(body);
  for (const side of [-1, 1]) {
    PARTS.arm(put(times(whole, turned([0, 2.04, side * 0.56], [-side * 2.6, 0, 0]))), dye);
    PARTS.leg(put(times(whole, at([0, 0.98, side * 0.26]))));
  }
  return s.geo();
}
