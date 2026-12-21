// 城堡戰的鏡頭：照 components/cannon/engine.js 的 fitRig／巡禮／繞場／updateRig 搬過來，不用 three.js。
// 路線與參數讀 components/cannon/rig.js，兩個引擎同一份。
import { FIT, TOUR, TOUR_SPEED, VIEW } from "@/components/cannon/rig";
import { identity, lookAt, multiply, perspective, transform, type M4, type V3 } from "@/lib/gl/math";

const DEG = Math.PI / 180;
const NEAR = 1, FAR = 900;
export interface Insets { top: number; right: number; bottom: number; left: number }
export interface Pose { focus: V3; dist: number; az: number; el: number; roll: number; rate: number }
/** 運鏡的一段：until 成立或過了 dur 秒就換下一段 */
export interface Shot { t?: number; dur?: number; until?: () => boolean; pose: (t: number) => Pose }

const camPos = (focus: V3, dist: number, az: number, el: number): V3 => [
  focus[0] + Math.cos(el) * Math.cos(az) * dist,
  focus[1] + Math.sin(el) * dist,
  focus[2] + Math.cos(el) * Math.sin(az) * dist,
];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const lerp = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const dist3 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** islands：兩座島的世界矩陣（巡禮的 at 是島自己的座標） */
export function createRig(islands: Float32Array[], reducedMotion: boolean) {
  const r = {
    baseAz: 0, baseEl: 0.6, baseDist: 110, focus0: [0, 0, 0] as V3, aspect: 1,
    cur: { focus: [0, 0, 0] as V3, dist: 110, az: 0, el: 0.6, roll: 0 },
    seq: [] as Shot[],
    shake: 0, inited: false,
  };
  const world = identity(), proj = identity();
  let size = { w: 1, h: 1, inset: { top: 0, right: 0, bottom: 0, left: 0 } as Insets };

  function fit(w: number, h: number, inset: Insets) {
    size = { w, h, inset };
    const fitW = Math.max(1, w - inset.left - inset.right), fitH = Math.max(1, h - inset.top - inset.bottom);
    r.aspect = fitW / fitH;
    r.baseAz = (90 + VIEW.az) * DEG;
    r.baseEl = Math.min(89, Math.max(-30, 40 + VIEW.el)) * DEG;
    r.focus0 = [VIEW.fx, 1.8 + VIEW.fy, VIEW.fz];
    const p = perspective(identity(), { fov: VIEW.fov, aspect: r.aspect, near: NEAR, far: FAR });
    let dist = 110;
    for (let k = 0; k < 4; k++) {
      const view = lookAt(identity(), camPos(r.focus0, dist, r.baseAz, r.baseEl), r.focus0);
      const vp = multiply(identity(), p, invertRigid(view));
      let mx = 0;
      for (const pt of FIT) { const n = transform(vp, pt as V3); mx = Math.max(mx, Math.abs(n[0]), Math.abs(n[1])); }
      dist *= mx / 0.98;
    }
    r.baseDist = dist * VIEW.zoom;
    perspective(proj, { fov: VIEW.fov, aspect: r.aspect, near: NEAR, far: FAR, view: { fullWidth: fitW, fullHeight: fitH, offsetX: -inset.left, offsetY: -inset.top, width: w, height: h } });
    if (!r.inited) { r.cur = { focus: [...r.focus0], dist: r.baseDist, az: r.baseAz, el: r.baseEl, roll: 0 }; r.inited = true; }
  }

  const basePose = (): Pose => ({ focus: r.focus0, dist: r.baseDist, az: r.baseAz, el: r.baseEl, roll: 0, rate: 3 });
  const pose = (o: { focus?: V3; k?: number; az?: number; el?: number; roll?: number; rate?: number }): Pose => ({
    focus: o.focus || r.focus0, dist: r.baseDist * (o.k ?? 1), az: r.baseAz + (o.az || 0), el: r.baseEl + (o.el || 0), roll: o.roll || 0, rate: o.rate || 6,
  });
  const ORBIT = 40, RAMP = 4;
  function orbitPose(t: number) {
    const turns = (t < RAMP ? (t * t * t) / (3 * RAMP * RAMP) : t - (RAMP * 2) / 3) / ORBIT;
    const a = turns * Math.PI * 2, along = Math.sin(a) ** 2;
    return pose({ k: 0.85 + along * 0.3, az: a, el: -0.2 + along * 0.22, rate: 2.5 });
  }
  function tourPoint(i: number) {
    const n = TOUR.length, p = TOUR[((i % n) + n) % n] as { az: number; el: number; team?: number; at?: V3; dist?: number };
    return {
      focus: p.at ? transform(islands[p.team!], p.at) : r.focus0,
      zoom: Math.log(p.at ? p.dist! * Math.max(1, 1.25 / r.aspect) : r.baseDist * 1.19),
      az: (p.az + 360 * Math.floor(i / n)) * DEG,
      el: p.el,
    };
  }
  function tourAt(u: number): Pose {
    const i = Math.floor(u), k = u - i, [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(tourPoint);
    const mix = (w: number, x: number, y: number, z: number) => x + 0.5 * k * (y - w + k * (2 * w - 5 * x + 4 * y - z + k * (3 * (x - y) + z - w)));
    const f = (axis: number) => mix(a.focus[axis], b.focus[axis], c.focus[axis], d.focus[axis]);
    return { focus: [f(0), f(1), f(2)], dist: Math.exp(mix(a.zoom, b.zoom, c.zoom, d.zoom)), az: mix(a.az, b.az, c.az, d.az), el: mix(a.el, b.el, c.el, d.el), roll: 0, rate: 6 };
  }
  function tourPose() {
    let u = 0, last = 0;
    return (t: number): Pose => {
      const here = tourAt(u), ahead = tourAt(u + 0.01);
      const moved = dist3(camPos(here.focus, here.dist, here.az, here.el), camPos(ahead.focus, ahead.dist, ahead.az, ahead.el)) + dist3(here.focus, ahead.focus);
      u += (t - last) * TOUR_SPEED * 0.01 * here.dist / moved;
      last = t;
      return { ...here, rate: Math.min(14, 2 + t * 2) };
    };
  }
  let showing: "orbit" | "tour" | null = null;
  function showcase(mode: "orbit" | "tour" | null) {
    if (reducedMotion && mode === "orbit") mode = null;
    if (mode === showing) return;
    showing = mode;
    const run = mode === "orbit" ? orbitPose : mode === "tour" ? (reducedMotion ? () => ({ ...tourAt(0), rate: 1e3 }) : tourPose()) : null;
    r.seq = run ? [{ until: () => showing !== mode, pose: run }] : [];
    const d = r.cur.az - r.baseAz;
    r.cur.az = r.baseAz + Math.atan2(Math.sin(d), Math.cos(d));
  }

  function update(dt: number) {
    let target = basePose();
    while (r.seq.length) {
      const s = r.seq[0];
      s.t = (s.t || 0) + dt;
      if (s.until ? s.until() : s.t >= (s.dur ?? 0)) { r.seq.shift(); continue; }
      target = s.pose(s.t);
      break;
    }
    const k = 1 - Math.exp(-dt * target.rate);
    r.cur.focus = lerp(r.cur.focus, target.focus, k);
    r.cur.dist += (target.dist - r.cur.dist) * k;
    r.cur.az += (target.az - r.cur.az) * k;
    r.cur.el += (target.el - r.cur.el) * k;
    r.cur.roll += (target.roll - r.cur.roll) * k;
    let eye = camPos(r.cur.focus, r.cur.dist, r.cur.az, r.cur.el);
    if (r.shake > 0.002) {
      const s = r.shake * r.cur.dist * 0.012;
      eye = add(eye, [(Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s]);
    }
    r.shake *= Math.exp(-dt * 6);
    lookAt(world, eye, r.cur.focus);
    if (r.cur.roll) {
      const c = Math.cos(r.cur.roll), s = Math.sin(r.cur.roll);
      multiply(world, world, new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    }
    return { world, proj };
  }

  /** 直接指定鏡頭方向（從焦點指向相機）；角度換算到基準角附近，回總覽時不會繞一大圈 */
  function rawPose(focus: V3, dist: number, dirVec: V3, rate: number): Pose {
    const l = Math.hypot(...dirVec), d: V3 = [dirVec[0] / l, dirVec[1] / l, dirVec[2] / l];
    let az = Math.atan2(d[2], d[0]);
    while (az - r.baseAz > Math.PI) az -= Math.PI * 2;
    while (az - r.baseAz < -Math.PI) az += Math.PI * 2;
    return { focus, dist, az, el: Math.asin(d[1]), roll: 0, rate };
  }
  return { rig: r, fit, showcase, update, pose, basePose, rawPose, showing: () => showing, size: () => size };
}

/** 相機矩陣只有旋轉與位移：反矩陣 = 轉置旋轉、反轉位移 */
function invertRigid(m: M4) {
  const out = identity();
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out[i * 4 + j] = m[j * 4 + i];
  for (let i = 0; i < 3; i++) out[12 + i] = -(m[12] * m[i * 4] + m[13] * m[i * 4 + 1] + m[14] * m[i * 4 + 2]);
  return out;
}
