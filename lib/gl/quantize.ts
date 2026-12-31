// 執行時才做的形狀換成引擎吃的格式（renderer.ts 的 Geo.arrays）：位置照外框壓成 16 位元、法線八面體 8 位元。
import type { V3 } from "./math";
import type { Geo } from "./renderer";

/** 單位法線（xyz 一組）→ 八面體編碼，對應 shaders.ts 的 octDecode */
export function octEncode(nor: ArrayLike<number>) {
  const out = new Int8Array((nor.length / 3) * 2), sign = (x: number) => (x >= 0 ? 1 : -1);
  for (let i = 0; i < nor.length / 3; i++) {
    const x = nor[i * 3], y = nor[i * 3 + 1], z = nor[i * 3 + 2], l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
    let a = x / l, b = y / l;
    if (z < 0) [a, b] = [(1 - Math.abs(b)) * sign(a), (1 - Math.abs(a)) * sign(b)];
    out[i * 2] = Math.round(a * 127); out[i * 2 + 1] = Math.round(b * 127);
  }
  return out;
}

export interface Shape { pos: ArrayLike<number>; nor?: ArrayLike<number>; uv?: ArrayLike<number>; idx: Uint16Array | Uint32Array }
/**
 * 做一個（或把 into 整個換掉的）形狀。into 給了就原地換：用它的 Draw 不用動，下一格重新上傳；
 * 影子要跟著變就自己叫 stage.moved()，有包圍球（Draw.bounds）的要拿掉或重算。沒給 nor 的只能用不看光的材質
 */
export function geoOf({ pos, nor, uv, idx }: Shape, into?: Geo): Geo {
  const v = pos.length / 3, min: V3 = [Infinity, Infinity, Infinity], max: V3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) { const c = i % 3; if (pos[i] < min[c]) min[c] = pos[i]; if (pos[i] > max[c]) max[c] = pos[i]; }
  const q = new Uint16Array(pos.length);
  for (let i = 0; i < pos.length; i++) { const c = i % 3; q[i] = Math.round(((pos[i] - min[c]) / (max[c] - min[c] || 1)) * 65535); }
  const next: Geo = { v, i: idx.length, min, max, big: idx instanceof Uint32Array, pos: 0, nor: 0, idx: 0, version: (into?.version ?? -1) + 1, arrays: { pos: q, nor: nor ? octEncode(nor) : null, idx, uv: uv ? Float32Array.from(uv) : null } };
  return into ? Object.assign(into, next) : next;
}
/** three.js 的 PlaneGeometry(w, h)：xy 平面、朝 +z，帶 uv；v0、v1 是貼圖上下的範圍（一張圖放好幾種） */
export const planeGeo = (w: number, h: number, v0 = 0, v1 = 1): Geo =>
  geoOf({ pos: [-w / 2, h / 2, 0, w / 2, h / 2, 0, -w / 2, -h / 2, 0, w / 2, -h / 2, 0], nor: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], uv: [0, v1, 1, v1, 0, v0, 1, v0], idx: new Uint16Array([0, 2, 1, 2, 3, 1]) });
