// 首頁背景飄的方塊（scene.js 的 stepDrift）。四站文字的位置是主執行緒每一格量好傳來的（DOM 只能在主執行緒量），方塊會讓開。
import { identity, type M4, type V3 } from "@/lib/gl/math";
import type { Draw, Geo, Mat } from "@/lib/gl/renderer";
import { quatAxisAngle, quatMul, type Quat } from "@/lib/gl/quat";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (k: number) => ((k = clamp(k)), k * k * (3 - 2 * k));
const HALF_FOV = Math.tan((13 * Math.PI) / 180);

export interface FlockFile {
  geo: Geo;
  m: number;
  drifts: { x: number; y: number; d: number; size: number; axis: V3; a: number; w: number; phase: number; color: V3 }[];
  hits: { i: number; side: number | null; min: V3; max: V3 }[];
  groups: V3[];
}
/** 主執行緒量的：四站文字的框（畫面座標） */
export interface Dom { texts: [number, number, number, number][] }
export interface View { W: number; H: number; pose: { ox: number; oy: number; d: number }; stage: number; y: number; over: number; camera: M4 }

/** 相機世界矩陣的旋轉部分換成四元數（three.js 的 setFromRotationMatrix） */
function quatOfMatrix(m: M4): Quat {
  const m11 = m[0], m12 = m[4], m13 = m[8], m21 = m[1], m22 = m[5], m23 = m[9], m31 = m[2], m32 = m[6], m33 = m[10], tr = m11 + m22 + m33;
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); return [(m32 - m23) * s, (m13 - m31) * s, (m21 - m12) * s, 0.25 / s]; }
  if (m11 > m22 && m11 > m33) { const s = 2 * Math.sqrt(1 + m11 - m22 - m33); return [0.25 * s, (m12 + m21) / s, (m13 + m31) / s, (m32 - m23) / s]; }
  if (m22 > m33) { const s = 2 * Math.sqrt(1 + m22 - m11 - m33); return [(m12 + m21) / s, 0.25 * s, (m23 + m32) / s, (m13 - m31) / s]; }
  const s = 2 * Math.sqrt(1 + m33 - m11 - m22); return [(m13 + m31) / s, (m23 + m32) / s, 0.25 * s, (m21 - m12) / s];
}
const apply = (m: M4, [x, y, z]: V3): V3 => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
function compose(out: Float32Array, at: number, [px, py, pz]: V3, [x, y, z, w]: Quat, [sx, sy, sz]: V3) {
  const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  out[at] = (1 - (yy + zz)) * sx; out[at + 1] = (xy + wz) * sx; out[at + 2] = (xz - wy) * sx; out[at + 3] = 0;
  out[at + 4] = (xy - wz) * sy; out[at + 5] = (1 - (xx + zz)) * sy; out[at + 6] = (yz + wx) * sy; out[at + 7] = 0;
  out[at + 8] = (xz + wy) * sz; out[at + 9] = (yz - wx) * sz; out[at + 10] = (1 - (xx + yy)) * sz; out[at + 11] = 0;
  out[at + 12] = px; out[at + 13] = py; out[at + 14] = pz; out[at + 15] = 1;
}

export function createFlock(F: FlockFile, mats: Mat[], geo: Geo, reduced: boolean) {
  const mat = mats[F.m], D = F.drifts.length;
  const driftDraw: Draw = { geo, mat, model: identity(), cast: false, receive: false, instances: { count: D, matrices: new Float32Array(D * 16), colors: Float32Array.from(F.drifts.flatMap((b) => b.color)) } };
  const drifts = F.drifts.map((d) => ({ ...d }));

  function drift(t: number, dt: number, v: View, dom: Dom) {
    const P = v.pose, focal = v.H / 2 / HALF_FOV, live = reduced ? 0 : 1, camQ = quatOfMatrix(v.camera);
    const shown = smooth((v.stage - 0.45) / 0.45) * (1 - smooth((v.over / v.H) * 2)); // 目錄進來就收掉，不搶教具
    driftDraw.visible = shown > 0;
    if (!driftDraw.visible) return;
    // 文字那一塊不放方塊：飄近了就縮小到沒有。座標是畫面的 -1..1，y 往上
    const r = dom.texts[clamp(Math.round(v.stage) - 1, 0, dom.texts.length - 1)] ?? [0, 0, 0, 0];
    const text = [(r[0] / v.W) * 2 - 1.08, (r[2] / v.W) * 2 - 0.92, 0.88 - (r[3] / v.H) * 2, 1.12 - (r[1] / v.H) * 2];
    const phone = v.W / v.H < 0.8, m = driftDraw.instances!.matrices;
    drifts.forEach((b, i) => {
      // 越遠的捲得越慢；捲出畫面就從另一頭回來
      const yy = ((((b.y + (v.y / v.H) * (0.55 / b.d) + 1.45) % 2.9) + 2.9) % 2.9) - 1.45, d = P.d * b.d;
      const px = ((b.x + Math.sin(t * 0.13 + b.phase) * 0.03 * live) * v.W) / 2, py = (yy * v.H) / 2 + Math.sin(t * 0.4 + b.phase) * 8 * live;
      b.a += b.w * live * dt;
      const at = apply(v.camera, [((px + P.ox * v.W) * d) / focal, ((py - P.oy * v.H) * d) / focal, -d]);
      const s = ((b.size * (phone ? 0.62 : 1) * d) / focal) * shown * smooth(Math.max(text[0] - b.x, b.x - text[1], text[2] - yy, yy - text[3]) / 0.15);
      compose(m, i * 16, at, quatMul(camQ, quatAxisAngle(b.axis, b.a)), [s, s, s]);
    });
    driftDraw.dirty = true;
  }

  return { draw: driftDraw, drift };
}
