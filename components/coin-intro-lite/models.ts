// 認識新臺幣的形狀，全部在 worker 裡做：畫框、展台、燈、硬幣與鈔票。尺寸跟 three.js 版共用 components/coin-intro/{layout,look}.ts。
// 不吃光的東西（金框、展台、燈）把顏色算好寫在頂點上，好幾塊合成一個形狀一次畫完。
import { COIN_THICK, FACE_INSET, FACE_LIFT, NOTE_CURL, NOTE_PARTS, NOTE_THICK } from "@/components/coin/money-size";
import { BRASS, CLIP, EDGE, HEAD, PLATE, PLINTH, SKIRTING, STAND_Z, TRACK, WALL, type IntroLayout, type Piece } from "@/components/coin-intro/layout";
import { GLOW, IRON, frameShape, gild, plinth } from "@/components/coin-intro/look";
import { identity, transform, type M4, type V3 } from "@/lib/gl/math";
import { compose, quatFromUnitVectors, type Q } from "@/lib/gl/obj";
import type { Geo } from "@/lib/gl/renderer";
import { boxShape, cylinderShape, flatGeo, sphereShape } from "@/lib/gl/shapes";
import { linear, offsetHSL } from "@/lib/gl/toon-color";

const LEVEL: Q = [0, 0, 0, 1];
export const at = (p: V3, q: Q = LEVEL, s: V3 = [1, 1, 1]): M4 => compose(identity(), p, q, s);
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
function normalOf(a: V3, b: V3, c: V3): V3 {
  const [x, y, z] = sub(b, a), [u, v, w] = sub(c, a), n: V3 = [y * w - z * v, z * u - x * w, x * v - y * u], l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}

/** 顏色（線性）：固定一個，或看頂點在這一塊裡的位置與面朝哪 */
type Paint = V3 | ((p: V3, n: V3) => V3);
/** 好幾塊合成一個形狀，每個頂點帶顏色（BasicMat 的 tint） */
export function soup() {
  const pos: number[] = [], col: number[] = [];
  const pot = {
    add(shape: ArrayLike<number>, paint: Paint, m?: M4) {
      for (let i = 0; i < shape.length; i += 9) {
        const local = [0, 3, 6].map((k): V3 => [shape[i + k], shape[i + k + 1], shape[i + k + 2]]), world = m ? local.map((p) => transform(m, p)) : local;
        const n = typeof paint === "function" ? normalOf(world[0], world[1], world[2]) : null;
        for (let k = 0; k < 3; k++) {
          pos.push(...world[k]);
          // shader 用 2.2 次方解回線性，所以存 1/2.2 次方
          for (const x of n ? (paint as (p: V3, n: V3) => V3)(local[k], n) : (paint as V3)) col.push(Math.round(Math.min(1, x) ** (1 / 2.2) * 255));
          col.push(255);
        }
      }
      return pot;
    },
    geo(): Geo { const geo = flatGeo(pos); geo.arrays!.col = Uint8Array.from(col); return geo; },
  };
  return pot;
}

/** 三色平塗的規則（components/cannon/toon.js）：頂面、右面各一個顏色，其他是底色。不會動的東西先算好 */
export const SIDE_RIGHT: V3 = [0.92, 0, -0.39];
const toon = (base: V3, top: V3, right: V3) => (_: V3, n: V3) => (n[1] > 0.55 ? top : n[0] * SIDE_RIGHT[0] + n[2] * SIDE_RIGHT[2] < -0.05 ? base : right);
const iron = toon(linear(IRON.base), linear(IRON.top), linear(IRON.right)), gilded = (_: V3, n: V3) => gild(n);

/** 踢腳板、軌道與燈 */
export function rigGeo(L: IntroLayout, skirting: V3) {
  const s = soup();
  s.add(boxShape(...SKIRTING), toon(skirting, offsetHSL(skirting, 0, -0.03, 0.09), offsetHSL(skirting, 0, 0.02, -0.11)), at([0, 0.27, WALL + 0.11]));
  s.add(boxShape(...TRACK), iron, at([0, L.lampY + 1.35, L.lampZ]));
  const tubes = HEAD.iron.map(([r0, r1, h, y]) => ({ shape: cylinderShape(r0, r1, h, 24), y })), bulb = sphereShape(HEAD.bulb.r, 20, 12), rod = cylinderShape(HEAD.rod.r, HEAD.rod.r, HEAD.rod.h, 10), glow = linear(GLOW);
  for (const { at: p, aim } of L.heads) {
    const l = Math.hypot(...aim), q = quatFromUnitVectors([0, -1, 0], [aim[0] / l, aim[1] / l, aim[2] / l]), head = at(p, q);
    for (const { shape, y } of tubes) s.add(shape, iron, at(transform(head, [0, y, 0]), q));
    s.add(bulb, glow, at(transform(head, [0, HEAD.bulb.y, 0]), q, [1, HEAD.bulb.flat, 1]));
    s.add(rod, iron, at([p[0], L.lampY + 0.9, L.lampZ]));
  }
  return s.geo();
}
/** 四座展台、夾住硬幣的金座與面額牌底下的銅片 */
export function standsGeo(L: IntroLayout) {
  const s = soup();
  for (const p of L.pieces) {
    if (p.bill) continue;
    for (const [w, h, d, y] of PLINTH) s.add(boxShape(w, h, d), plinth, at([p.x, y, STAND_Z]));
    for (const side of [-1, 1]) s.add(boxShape(...CLIP.size), gilded, at([p.x + side * p.w * CLIP.x, CLIP.y, STAND_Z]));
    s.add(boxShape(PLATE.coin.w + BRASS.rim, BRASS.h, BRASS.d), gilded, at([p.x, PLATE.coin.y, STAND_Z + PLATE.coin.z]));
  }
  return s.geo();
}
/** 金框與掛在下緣的銅片；原點在畫的中心、牆面 */
export function frameGeo(p: Piece) {
  const W = p.w + EDGE * 2, H = p.h + EDGE * 2;
  return soup().add(frameShape(W, H), gilded).add(boxShape(PLATE.bill.w + BRASS.rim, BRASS.h, BRASS.d), gilded, at([0, -H / 2, PLATE.bill.z])).geo();
}

/** 帶貼圖座標的形狀：points 三個一組是一個三角形，uv 由 xy 在 w × h 裡的位置算 */
function mapped(points: V3[], w: number, h: number) {
  const geo = flatGeo(points.flat());
  geo.arrays!.uv = Float32Array.from(points.flatMap(([x, y]) => [x / w + 0.5, y / h + 0.5]));
  return geo;
}
/** w × h 的平面，左右切成 parts 段；lift 給每個 x 的 z */
function sheet(w: number, h: number, parts = 1, lift = (_: number) => 0) {
  const out: V3[] = [];
  for (let i = 0; i < parts; i++) {
    const [x0, x1] = [i, i + 1].map((k) => (k / parts - 0.5) * w), z0 = lift(x0), z1 = lift(x1), a: V3 = [x0, h / 2, z0], b: V3 = [x0, -h / 2, z0], c: V3 = [x1, -h / 2, z1], d: V3 = [x1, h / 2, z1];
    out.push(a, b, d, b, c, d);
  }
  return out;
}
export const cardGeo = (w: number, h: number) => mapped(sheet(w, h), w, h);
function disc(r: number, seg: number) {
  const rim = (i: number): V3 => { const a = (i / seg) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, 0]; };
  return mapped(Array.from({ length: seg }, (_, i) => [[0, 0, 0] as V3, rim(i), rim(i + 1)]).flat(), r * 2, r * 2);
}

/**
 * 一枚錢（components/coin/money3d.js 的 strike）：中心在原點、人像那面朝 +z。照片浮在表面 lift 高；
 * front 直接放，back 要再繞直軸轉半圈。鈔票兩端往牆裡翹一點點
 */
export function moneyGeo({ bill, w, h, scale, thin }: Piece) {
  const deep = scale * thin, t = (bill ? NOTE_THICK : COIN_THICK) * deep, lift = t / 2 + FACE_LIFT * deep;
  if (!bill) {
    const face = disc(h / 2 - FACE_INSET * scale, 48), body = cylinderShape(h / 2, h / 2, t, 48);
    for (let i = 0; i < body.length; i += 3) [body[i + 1], body[i + 2]] = [-body[i + 2], body[i + 1]]; // 躺著的圓柱立起來（rotateX 90 度）
    return { body: flatGeo(body), front: face, back: face, lift };
  }
  const curl = (x: number) => NOTE_CURL * deep * (Math.abs(x) / (w / 2)) ** 3, body: number[] = [];
  const quad = (a: V3, b: V3, c: V3, d: V3) => body.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < NOTE_PARTS; i++) {
    const [x0, x1] = [i, i + 1].map((k) => (k / NOTE_PARTS - 0.5) * w), z0 = -curl(x0), z1 = -curl(x1), y = h / 2, k = t / 2;
    quad([x0, -y, z0 + k], [x1, -y, z1 + k], [x1, y, z1 + k], [x0, y, z0 + k]);
    quad([x1, -y, z1 - k], [x0, -y, z0 - k], [x0, y, z0 - k], [x1, y, z1 - k]);
    quad([x0, y, z0 + k], [x1, y, z1 + k], [x1, y, z1 - k], [x0, y, z0 - k]);
    quad([x0, -y, z0 - k], [x1, -y, z1 - k], [x1, -y, z1 + k], [x0, -y, z0 + k]);
    if (i === 0) quad([x0, -y, z0 - k], [x0, -y, z0 + k], [x0, y, z0 + k], [x0, y, z0 - k]);
    if (i === NOTE_PARTS - 1) quad([x1, -y, z1 + k], [x1, -y, z1 - k], [x1, y, z1 - k], [x1, y, z1 + k]);
  }
  return { body: flatGeo(body), front: mapped(sheet(w, h, NOTE_PARTS, (x) => -curl(x)), w, h), back: mapped(sheet(w, h, NOTE_PARTS, curl), w, h), lift };
}
