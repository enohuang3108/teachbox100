// three.js 的曲線，只留會用到的：CatmullRomCurve3（closed、"catmullrom"）、LineCurve、ArcCurve、CurvePath。
// 算法與取樣數照抄，兩版的鏡頭路線才會逐格一樣（curve.test.ts 對照 three.js）。worker 不能 import three，所以自己有一份。
export interface P2 { x: number; y: number }
export interface P3 extends P2 { z: number }

/** three.js 的 arcLengthDivisions */
const DIVISIONS = 200;

/** t 是參數，u 是走過的路長比例（three.js 的 getPointAt） */
export class Curve<P extends P2 | P3> {
  private arcs: number[] | null = null;
  constructor(readonly getPoint: (t: number) => P) {}
  private lengths() {
    if (this.arcs) return this.arcs;
    const arcs = [0];
    let last = this.getPoint(0);
    for (let k = 1; k <= DIVISIONS; k++) {
      const at = this.getPoint(k / DIVISIONS), z = "z" in at ? at.z - (last as P3).z : 0;
      arcs.push(arcs[k - 1] + Math.sqrt((at.x - last.x) ** 2 + (at.y - last.y) ** 2 + z * z));
      last = at;
    }
    return (this.arcs = arcs);
  }
  getLength() { return this.lengths()[DIVISIONS]; }
  getPointAt(u: number): P {
    const arcs = this.lengths(), want = u * arcs[DIVISIONS];
    let low = 0, high = DIVISIONS;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (arcs[mid] < want) low = mid + 1;
      else if (arcs[mid] > want) high = mid - 1;
      else return this.getPoint(mid / DIVISIONS);
    }
    return this.getPoint((high + (want - arcs[high]) / (arcs[high + 1] - arcs[high])) / DIVISIONS);
  }
}

/** 首尾相接、經過每一點的平滑曲線 */
export function loop(points: readonly (readonly number[])[], tension: number) {
  const n = points.length;
  return new Curve<P3>((t) => {
    const p = n * t, whole = Math.floor(p), w = p - whole, i = whole > 0 ? whole : whole + (Math.floor(Math.abs(whole) / n) + 1) * n;
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[(i + k) % n]);
    const axis = (k: number) => {
      const t0 = tension * (c[k] - a[k]), t1 = tension * (d[k] - b[k]);
      return b[k] + t0 * w + (-3 * b[k] + 3 * c[k] - 2 * t0 - t1) * w * w + (2 * b[k] - 2 * c[k] + t0 + t1) * w * w * w;
    };
    return { x: axis(0), y: axis(1), z: axis(2) };
  });
}

export const line = (a: P2, b: P2) => new Curve<P2>((t) => (t === 1 ? { x: b.x, y: b.y } : { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }));
/** 圓弧：從 start 轉 sweep（弧度，負的是順時針） */
export const arc = (x: number, y: number, radius: number, start: number, sweep: number) =>
  new Curve<P2>((t) => ({ x: x + radius * Math.cos(start + t * sweep), y: y + radius * Math.sin(start + t * sweep) }));

/** 幾段平面曲線接成一條，t 照整條的路長走（three.js 的 CurvePath） */
export class CurvePath {
  private readonly ends: number[] = [];
  constructor(private readonly curves: Curve<P2>[]) {
    let sum = 0;
    for (const c of curves) this.ends.push((sum += c.getLength()));
  }
  getLength() { return this.ends.at(-1)!; }
  getPoint(t: number): P2 {
    const d = t * this.getLength(), i = Math.max(0, this.ends.findIndex((end) => end >= d)), length = this.curves[i].getLength();
    return this.curves[i].getPointAt(length === 0 ? 0 : 1 - (this.ends[i] - d) / length);
  }
  getTangent(t: number): P2 {
    const a = this.getPoint(Math.max(0, t - 0.0001)), b = this.getPoint(Math.min(1, t + 0.0001)), l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  }
}
