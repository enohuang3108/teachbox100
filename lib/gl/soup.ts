// 好幾塊形狀合成一個、每個頂點帶顏色：不吃光的東西一次畫完。
import { identity, transform, type M4, type V3 } from "./math";
import { compose, type Q } from "./obj";
import type { Geo } from "./renderer";
import { flatGeo } from "./shapes";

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
