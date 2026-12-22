// 大小會變的靜態場景：一批零件擺好、合併成一個形狀。之後換大小只改頂點、重新上傳同一組緩衝，不用刪掉重建（繪製項目一直是同一個）。
import { identity } from "./math";
import type { V3 } from "./math";
import type { Draw, Geo } from "./renderer";
import { sphereOf } from "./scene-file";

export interface Piece {
  draw: Draw;
  /** 基準大小時的位置 */
  at: V3;
  /** 寬、深每多 1，位置移多少（x、z） */
  move: [number, number];
  /** 寬、深每多 1，自己變寬多少：以中心為界往兩邊拉開，圓角不變 */
  grow: [number, number];
}

/** 材質、投不投影子、平面著色一樣的併成一批。回傳繪製項目，與換大小的 resize（跟基準差多少） */
export function stretchBatches(pieces: Piece[]) {
  const groups = new Map<string, Piece[]>(), mats = new Map<unknown, number>();
  for (const p of pieces) {
    const { mat, cast, receive, geo } = p.draw;
    if (!mats.has(mat)) mats.set(mat, mats.size);
    const key = [mats.get(mat), cast, receive, !!geo.flat].join();
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  const batches = [...groups.values()].map((list) => {
    const v = list.reduce((n, p) => n + p.draw.geo.v, 0), i = list.reduce((n, p) => n + p.draw.geo.i, 0), first = list[0].draw;
    const idx = v > 65535 ? new Uint32Array(i) : new Uint16Array(i), nor = first.geo.flat ? null : new Int8Array(v * 2);
    // 還原成浮點（形狀自己的座標）：之後換大小都從這份算，不會越算越偏
    const local = new Float32Array(v * 3);
    let av = 0, ai = 0;
    for (const { draw: { geo } } of list) {
      const src = geo.arrays!;
      for (let k = 0; k < geo.v * 3; k++) local[av * 3 + k] = geo.min[k % 3] + (src.pos[k] / 65535) * (geo.max[k % 3] - geo.min[k % 3]);
      if (nor) nor.set(src.nor!, av * 2);
      for (let k = 0; k < geo.i; k++) idx[ai + k] = src.idx[k] + av;
      av += geo.v; ai += geo.i;
    }
    const geo: Geo = { v, i, min: [0, 0, 0], max: [1, 1, 1], big: v > 65535, flat: first.geo.flat, pos: 0, nor: 0, idx: 0, version: 0, arrays: { pos: new Uint16Array(v * 3), nor, idx } };
    const draw: Draw = { ...first, geo, model: identity() };
    return { list, local, draw };
  });
  return {
    draws: batches.map((b) => b.draw),
    /** dw、dd：寬與深比匯出時的基準多多少 */
    resize(dw: number, dd: number) {
      for (const { list, local, draw } of batches) {
        const { geo } = draw, placed = new Float32Array(local.length), min: V3 = [Infinity, Infinity, Infinity], max: V3 = [-Infinity, -Infinity, -Infinity];
        let k = 0;
        for (const p of list) {
          const x = p.at[0] + p.move[0] * dw, z = p.at[2] + p.move[1] * dd, gx = (p.grow[0] * dw) / 2, gz = (p.grow[1] * dd) / 2;
          for (const end = k + p.draw.geo.v * 3; k < end; k += 3) {
            placed[k] = local[k] + x + Math.sign(local[k]) * gx;
            placed[k + 1] = local[k + 1] + p.at[1];
            placed[k + 2] = local[k + 2] + z + Math.sign(local[k + 2]) * gz;
            for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], placed[k + a]); max[a] = Math.max(max[a], placed[k + a]); }
          }
        }
        const pos = geo.arrays!.pos;
        for (let n = 0; n < placed.length; n++) { const a = n % 3; pos[n] = Math.round(((placed[n] - min[a]) / (max[a] - min[a] || 1)) * 65535); }
        geo.min = min; geo.max = max; geo.version!++;
        draw.bounds = sphereOf(geo);
      }
    },
  };
}
