// 看展的人：零件是 components/home-lite/folk-parts.ts，關節與動作用首頁的 home-lite/folk.ts。平塗不吃光，只有位置與顏色。
import type { Guest } from "@/components/coin-intro/layout";
import { dim } from "@/components/coin-intro/look";
import { createFolk, type FolkFile } from "@/components/home-lite/folk";
import { partGeos } from "@/components/home-lite/folk-parts";
import type { V3 } from "@/lib/gl/math";
import type { BasicMat, Geo } from "@/lib/gl/renderer";

const WHITE: V3 = [1, 1, 1];
let shapes: Record<string, Geo> | null = null;

/** 人在首頁的比例：地景縮到 0.7，人再放大 1.36 */
const LAND = 0.7, GROWN = 1.36;
export function createGuests(guests: Guest[], people: Record<string, string>, navy: string, mat: BasicMat) {
  const all = (shapes ??= partGeos());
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
