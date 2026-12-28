// 鋪軌大作戰的東西在自己引擎裡怎麼存：同一種零件（方塊、圓錐、幾種圓柱…）全場只有一次繪製，每一份是一個矩陣加一個顏色；
// 石頭每顆形狀都不同，照顏色各合成一大批，動到的那顆才改頂點。整張地圖十幾次繪製（three.js 版約 700 次）。
import { SLAB_BEVEL, bump, type Part, type Shape } from "@/components/rail-rush/models";
import { identity, multiply, type M4, type V3 } from "@/lib/gl/math";
import { compose, quatFromEuler, type Q } from "@/lib/gl/obj";
import type { Draw, Geo } from "@/lib/gl/renderer";
import { boxShape, cylinderShape, dodecahedronShape, extrudeShape, flatGeo, icosahedronShape } from "@/lib/gl/shapes";

/** 網頁色碼換成線性顏色 */
export const linear = (hex: string): V3 => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as V3;
const WHITE: V3 = [1, 1, 1];

// ---------- 重複擺放的零件 ----------
interface Batch { draw: Draw; free: number[]; room: number }
const batches = new Map<string, Batch>();
/** 單位大小的形狀，實際大小寫在矩陣裡 */
function unitOf(s: Shape): { key: string; size: V3; make: () => number[] } | null {
  if (s.k === "box") return { key: "box", size: s.size, make: () => boxShape(1, 1, 1) };
  if (s.k === "ico") return { key: "ico", size: [s.r, s.r, s.r], make: icosahedronShape };
  if (s.k === "cylinder") {
    const ratio = Math.round((s.top / s.bottom) * 1e4) / 1e4;
    return { key: `cylinder${ratio}|${s.seg}`, size: [s.bottom, s.h, s.bottom], make: () => cylinderShape(s.top / s.bottom, 1, 1, s.seg) };
  }
  return null;
}
function slotIn(key: string, make: () => number[], cast: boolean) {
  let b = batches.get(key);
  if (!b) {
    b = { free: [], room: 0, draw: { geo: flatGeo(make()), mat: { k: "lambert", color: WHITE }, model: identity(), cast, receive: true, instances: { count: 0, matrices: new Float32Array(0), colors: new Float32Array(0) } } };
    batches.set(key, b);
  }
  const inst = b.draw.instances!, slot = b.free.pop() ?? inst.count++;
  if (slot >= b.room) {
    b.room = Math.max(32, b.room * 2);
    const { matrices, colors } = inst;
    (inst.matrices = new Float32Array(b.room * 16)).set(matrices);
    (inst.colors = new Float32Array(b.room * 3)).set(colors!);
  }
  return { batch: b, slot };
}

// ---------- 石頭與地形 ----------
/** 石頭、山、水出得了的範圍：量化位置用，整張地圖固定一個框，動一顆不用重算其他顆 */
const MIN: V3 = [-16, -0.6, -20], SPAN: V3 = [32, 3.4, 40];
const rocks = new Map<string, { draw: Draw; pos: Uint16Array; used: number }>();
function rockIn(color: string, vertices: number) {
  let r = rocks.get(color);
  if (!r) {
    const geo: Geo = { v: 0, i: 0, min: MIN, max: [MIN[0] + SPAN[0], MIN[1] + SPAN[1], MIN[2] + SPAN[2]], big: false, flat: true, pos: 0, nor: -1, idx: 0, version: 0, arrays: { pos: new Uint16Array(0), nor: null, idx: Uint16Array.from({ length: 65535 }, (_, i) => i) } };
    r = { pos: new Uint16Array(0), used: 0, draw: { geo, mat: { k: "lambert", color: linear(color) }, model: identity(), cast: true, receive: true } };
    rocks.set(color, r);
  }
  const start = r.used;
  r.used += vertices;
  if (r.used * 3 > r.pos.length) { const next = new Uint16Array(Math.max(r.used * 3, r.pos.length * 2)); next.set(r.pos); r.pos = next; }
  r.draw.geo.v = r.draw.geo.i = r.used;
  return { batch: r, start };
}
const dodecahedron = dodecahedronShape().map(Math.fround);
function rockShape(s: Shape) {
  if (s.k === "slab") return extrudeShape(s.points, s.height, SLAB_BEVEL.thickness, SLAB_BEVEL.size);
  if (s.k === "tris") return s.v;
  if (s.k !== "bumpy") throw new Error("不是石頭");
  const out = [...dodecahedron];
  for (let i = 0; i < out.length; i += 3) { const k = bump(out[i], out[i + 1], out[i + 2], s.salt); for (let a = 0; a < 3; a++) out[i + a] *= k * s.size[a]; }
  return out;
}

// ---------- 一組零件：一起動的（一棵樹、一節車、一格鐵軌） ----------
type Item = { batch: Batch; slot: number; local: M4; color: V3 } | { batch: ReturnType<typeof rockIn>["batch"]; start: number; at: Float32Array };
export class Prop {
  private items: Item[];
  private last = new Float32Array(16).fill(NaN);
  private world = identity();
  constructor(parts: Part[], cast = true) {
    this.items = parts.map((part): Item => {
      const unit = unitOf(part.shape);
      if (unit) {
        const at = slotIn(cast ? unit.key : `${unit.key}|no-shadow`, unit.make, cast);
        const size = unit.size.map((x, i) => x * part.s[i]) as V3;
        const color = linear(part.color);
        at.batch.draw.instances!.colors!.set(color, at.slot * 3);
        return { ...at, color, local: compose(identity(), part.p, quatFromEuler(part.r), size) };
      }
      const pos = rockShape(part.shape), m = compose(identity(), part.p, quatFromEuler(part.r), part.s), at = new Float32Array(pos.length);
      for (let i = 0; i < pos.length; i += 3) for (let a = 0; a < 3; a++) at[i + a] = m[a] * pos[i] + m[4 + a] * pos[i + 1] + m[8 + a] * pos[i + 2] + m[12 + a];
      return { ...rockIn(part.color, pos.length / 3), at };
    });
  }
  /** 擺到世界裡；scale 0 是藏起來。跟上次一樣就不動 */
  place(p: V3, q: Q, scale: number | V3) {
    const m = compose(this.world, p, q, typeof scale === "number" ? [scale, scale, scale] : scale);
    if (m.every((x, i) => x === this.last[i])) return;
    this.last.set(m);
    for (const item of this.items) {
      if ("slot" in item) {
        const i = item.slot * 16;
        multiply(item.batch.draw.instances!.matrices.subarray(i, i + 16), m, item.local);
        item.batch.draw.dirty = true;
        continue;
      }
      const { batch, at, start } = item, { pos } = batch;
      for (let i = 0; i < at.length; i += 3)
        for (let a = 0; a < 3; a++) pos[start * 3 + i + a] = Math.round(((m[a] * at[i] + m[4 + a] * at[i + 1] + m[8 + a] * at[i + 2] + m[12 + a] - MIN[a]) / SPAN[a]) * 65535);
      batch.draw.geo.version!++;
      rocksMoved = true;
    }
  }
  /** 往另一個顏色淡過去幾成；只有重複擺放的零件會變 */
  private tinted = 0;
  tint(to: string, k: number) {
    if (k === this.tinted) return;
    this.tinted = k;
    const goal = linear(to);
    for (const item of this.items) if ("slot" in item) {
      item.batch.draw.instances!.colors!.set(item.color.map((c, i) => c + (goal[i] - c) * k), item.slot * 3);
      item.batch.draw.dirty = true;
    }
  }
  /** 收掉：重複擺放的位子讓給之後的；石頭縮成一點，換地圖時一起清 */
  remove() {
    this.place([0, 0, 0], [0, 0, 0, 1], 0);
    for (const item of this.items) if ("slot" in item) item.batch.free.push(item.slot);
    this.items = [];
  }
}
let rocksMoved = false;
/** 換地圖：石頭整批重來（之前的都要先 remove） */
export function clearRocks() { for (const r of rocks.values()) r.used = 0; }

/** 這一格要畫的，與影子要不要重畫（重複擺放的由渲染器自己看） */
export function draws(): { list: Draw[]; shadow: boolean } {
  const shadow = rocksMoved, list = [...batches.values()].map((b) => b.draw);
  for (const r of rocks.values()) if (r.used) { r.draw.geo.arrays!.pos = r.pos.subarray(0, r.used * 3); list.push(r.draw); }
  rocksMoved = false;
  return { list, shadow };
}
