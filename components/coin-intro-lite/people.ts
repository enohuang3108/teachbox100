// 看展的人：零件照 components/home/islands/folk.js 的 PARTS，關節與動作用首頁的 home-lite/folk.ts。平塗不吃光，只有位置與顏色。
import type { Guest } from "@/components/coin-intro/layout";
import { dim } from "@/components/coin-intro/look";
import { createFolk, type FolkFile } from "@/components/home-lite/folk";
import type { V3 } from "@/lib/gl/math";
import { quatFromEuler } from "@/lib/gl/obj";
import type { BasicMat, Geo } from "@/lib/gl/renderer";
import { cylinderShape, latheShape, sphereShape, torusShape } from "@/lib/gl/shapes";
import { linear } from "@/lib/gl/toon-color";
import { at, soup } from "./models";

const PI = Math.PI, WHITE: V3 = [1, 1, 1], DARK = linear("#3f2e28"), BLACK = linear("#1f1714"), NOSE = linear("#ee7a5c");
const ball = (r: number, seg = 12) => sphereShape(r, seg, Math.round(seg * 0.75));
const turned = (p: V3, r: V3) => at(p, quatFromEuler(r));
/** 圓頭的桿子：上端在原點、往下長 */
const limb = (r0: number, r1: number, h: number, c: V3) => soup().add(cylinderShape(r0, r1, h, 8), c, at([0, -h / 2, 0])).add(sphereShape(r0, 8, 6), c).add(sphereShape(r1, 8, 6), c, at([0, -h, 0])).geo();
const lathe = (points: [number, number][], c: V3) => soup().add(latheShape(points, 28), c, at([0, 0, 0], undefined, [0.86, 1, 1])).geo();

/** 臉都朝 +x。白的由每一個人自己的顏色決定 */
const PARTS: Record<string, () => Geo> = {
  leg: () => limb(0.13, 0.11, 1, DARK),
  hips: () => lathe([[0, 0.66], [0.4, 0.68], [0.64, 0.86], [0.74, 1.1], [0, 1.2]], DARK),
  coat: () => lathe([[0, 0.98], [0.72, 1], [0.84, 1.16], [0.86, 1.4], [0.78, 1.76], [0.62, 2.12], [0.4, 2.36], [0, 2.46]], WHITE),
  scarf: () => soup().add(torusShape(0.33, 0.15, 8, 18), WHITE, turned([0, 2.4, 0], [PI / 2, 0, 0])).geo(),
  head: () => soup().add(ball(0.5, 24), WHITE, at([0, 2.84, 0], undefined, [0.96, 1.04, 1])).geo(),
  cap: () => soup().add(sphereShape(0.54, 24, 10, 0.46), WHITE, turned([-0.02, 2.87, 0], [0, 0, 0.28])).add(ball(0.13), WHITE, at([-0.16, 3.44, 0])).geo(),
  face: () => {
    const s = soup().add(ball(0.13), NOSE, at([0.5, 2.78, 0])).add(ball(0.07), BLACK, at([0.43, 2.6, 0], undefined, [0.7, 0.55, 1.5]));
    for (const z of [-0.21, 0.21]) s.add(ball(0.065), BLACK, at([0.45, 2.86, z]));
    return s.geo();
  },
  arm: () => limb(0.17, 0.15, 1.05, WHITE),
  hand: () => soup().add(ball(0.15), WHITE, at([0, -1.17, 0])).geo(),
};
let shapes: Record<string, Geo> | null = null;

/** 人在首頁的比例：地景縮到 0.7，人再放大 1.36 */
const LAND = 0.7, GROWN = 1.36;
export function createGuests(guests: Guest[], people: Record<string, string>, navy: string, mat: BasicMat) {
  const all = (shapes ??= Object.fromEntries(Object.entries(PARTS).map(([name, make]) => [name, make()])));
  const joints: FolkFile["joints"] = [{ parent: -1, p: [0, 0, 0], r: [0, 0, 0], s: [1, 1, 1] }], sets = new Map<string, { joints: number[]; colors: V3[] }>();
  const joint = (parent: number, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s = 1) => joints.push({ parent, p, r, s: [s, s, s] }) - 1;
  const part = (parent: number, name: string, color = WHITE, p?: V3) => { const j = joint(parent, p), set = sets.get(name) ?? { joints: [], colors: [] }; sets.set(name, set); set.joints.push(j); set.colors.push(color); return j; };
  const actors = guests.map((o, i): FolkFile["actors"][number] => {
    const dye = (hex: string) => dim(hex, navy), coat = dye(people[o.coat]), skin = dye(o.skin), home = o.at.map((v) => v / LAND) as V3;
    const root = joint(0, home, [0, o.turn, 0], GROWN * (o.size ?? 1)), body = joint(root), legs = [-0.26, 0.26].map((z) => part(body, "leg", WHITE, [0, 0.98, z]));
    const top = joint(body); part(top, "hips"); part(top, "coat", coat); part(top, "scarf", dye(people[o.scarf]));
    const neck = joint(top); part(neck, "head", skin); part(neck, "face"); part(neck, "cap", dye(people[o.cap]));
    const arms = [-1, 1].map((s) => { const arm = part(top, "arm", coat, [0, 2.04, s * 0.56]); part(arm, "hand", skin); return arm; });
    return { root, body, top, neck, legs, arms, home, turn: o.turn, phase: i * 1.7, to: null, pose: o.pose ?? "wait", sheep: false, duck: false };
  });
  const colors: number[] = [];
  const file: FolkFile = {
    parent: [LAND, 0, 0, 0, 0, LAND, 0, 0, 0, 0, LAND, 0, 0, 0, 0, 1], joints, actors, end: 0,
    sets: [...sets].map(([name, set]) => { const first = colors.length; colors.push(...set.colors.flat()); return { geo: all[name], m: 0, cast: false, colors: first, joints: set.joints }; }),
  };
  return createFolk(file, [mat], (geo) => geo, (first, n) => Float32Array.from(colors.slice(first, first + n)));
}
