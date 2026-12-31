// 玻璃罩裡的扭蛋：球跟球、球跟罩子的碰撞自己算，沒有動靜就睡著。
// 純函式、亂數種子由外面給（頁面用 pageSeed，每次開都不一樣）；同一個種子，three.js 版（components/draw/engine.js）與自己的引擎（components/draw-lite/machines/gacha.ts）跑出來一模一樣。
import { compose } from "@/lib/gl/obj";
import type { V3 } from "@/lib/gl/math";
import { quatAxisAngle, quatMul, type Quat } from "@/lib/gl/quat";

/** p 是罩子中心起算的位置，o 是上一步的位置（速度藏在兩個的差） */
export interface Ball { p: V3; o: V3; q: Quat; color: number }
/** 每次開頁都不同的種子。主執行緒才叫：worker 的 timeOrigin 是另一個，要由 init 帶過去。比對截圖時 compare.mjs 把它固定住 */
export const pageSeed = () => Math.floor(performance.timeOrigin) | 0;

export interface Bowl {
  /** 罩子半徑、中心高度、球最大的半徑、底盤高度 */
  GR: number; CY: number; r: number; floor?: number;
  colors: number;
  seed?: number;
}

const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const len = (v: V3) => Math.hypot(v[0], v[1], v[2]);

export function createBalls({ GR, CY, r, floor = 8.3, colors, seed = 20 }: Bowl) {
  const rnd = random(seed), FLOOR = floor - CY, balls: Ball[] = [], d: V3 = [0, 0, 0];
  let radius = r, calm = 0, version = 0;
  const wake = () => { calm = 0; };

  function add(settled: boolean) {
    const a = rnd() * Math.PI * 2, k = rnd() * 2.2, p: V3 = [Math.cos(a) * k, settled ? rnd() * 5 - 3 : 2.4 + rnd(), Math.sin(a) * k];
    // 均勻的隨機方向
    const u = rnd(), v = rnd() * Math.PI * 2, w = rnd() * Math.PI * 2, i = Math.sqrt(1 - u), j = Math.sqrt(u);
    balls.push({ p, o: [...p], q: [i * Math.sin(v), i * Math.cos(v), j * Math.sin(w), j * Math.cos(w)], color: Math.floor(rnd() * colors) });
    version++; wake();
  }
  function remove(b: Ball) { const i = balls.indexOf(b); if (i >= 0) { balls.splice(i, 1); version++; wake(); } }

  function substep(h: number, stir: number) {
    for (const { p, o } of balls) {
      for (let c = 0; c < 3; c++) d[c] = (p[c] - o[c]) * 0.985;
      const l = len(d), cap = l > 0.35 ? 0.35 / l : 1;
      for (let c = 0; c < 3; c++) { o[c] = p[c]; p[c] += d[c] * cap; }
      p[1] -= 26 * h * h;
      if (stir > 0) {
        // 旋鈕帶動底盤：繞著圈往上翻
        p[0] += (-p[2] * 26 + (rnd() - 0.5) * 160) * stir * h * h; p[2] += (p[0] * 26 + (rnd() - 0.5) * 160) * stir * h * h;
        if (p[1] < -0.5) p[1] += rnd() * 120 * stir * h * h;
      }
    }
    const w = radius * 2, max = GR - radius - 0.1;
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i].p, b = balls[j].p, x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l2 = x * x + y * y + z * z;
        if (l2 >= w * w) continue;
        const l = Math.sqrt(l2) || 1e-3, k = (w - l) / l / 2;
        a[0] -= x * k; a[1] -= y * k; a[2] -= z * k; b[0] += x * k; b[1] += y * k; b[2] += z * k;
      }
      for (const { p } of balls) { const l = len(p); if (l > max) for (let c = 0; c < 3; c++) p[c] *= max / l; if (p[1] < FLOOR + radius) p[1] = FLOOR + radius; }
    }
  }

  return {
    balls: balls as readonly Ball[],
    get radius() { return radius; },
    /** 有幾顆、各是什麼顏色變了就加一 */
    get version() { return version; },
    /** 有幾顆就放幾顆；settled 是一開始就堆好，不從上面掉 */
    setCount(n: number, settled = false) {
      while (balls.length > n) remove(balls[balls.length - 1]);
      while (balls.length < n) add(settled);
    },
    /** 全部有幾顆：多的時候每顆小一點，疊起來才不會超過罩子 */
    setTotal(n: number) { radius = Math.min(r, GR * Math.cbrt(0.34 / Math.max(1, n))); wake(); },
    /** 最靠近出口的那一顆 */
    lowest: () => balls.reduce<Ball | null>((a, b) => (a && a.p[1] + Math.hypot(a.p[0], a.p[2]) * 0.4 < b.p[1] + Math.hypot(b.p[0], b.p[2]) * 0.4 ? a : b), null),
    remove,
    /** 回傳還有沒有在動；stir 是旋鈕攪動的力道（0–1） */
    step(dt: number, stir: number) {
      if (stir > 0) wake();
      if (calm > 0.6) return false;
      const n = 2; let moved = 0;
      for (let k = 0; k < n; k++) substep(dt / n, stir);
      for (const b of balls) {
        const x = b.p[0] - b.o[0], y = b.p[1] - b.o[1], z = b.p[2] - b.o[2], l = Math.hypot(x, y, z), s = Math.hypot(x, z);
        moved = Math.max(moved, l);
        if (l > 0.002 && s > 1e-4) b.q = quatMul(quatAxisAngle([z / s, 0, -x / s], (s * n) / radius), b.q);
      }
      calm = moved < 0.012 ? calm + dt : 0;
      return true;
    },
    /** 每一顆的擺放矩陣（16 個一組），座標是機器的 */
    write(out: Float32Array) {
      const k = radius / r;
      balls.forEach(({ p, q }, i) => compose(out.subarray(i * 16, i * 16 + 16), [p[0], p[1] + CY, p[2]], q, [k, k, k]));
    },
  };
}
export type Balls = ReturnType<typeof createBalls>;
