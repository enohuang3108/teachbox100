// 抽籤島的位置、鏡頭與時間軸：純數學，three.js 版（engine.js）與自己的引擎（components/draw-lite/）共用。
import type { Insets, Orbit } from "@/lib/gl/orbit";
import type { V3 } from "@/lib/gl/math";
import type { GachaPhase, ToolKey } from "./types";

const DEG = Math.PI / 180;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export const FOV = 26;
export const HALF_FOV = Math.tan((FOV / 2) * DEG);
/** 球、名單最多畫幾個 */
export const MAX_BALLS = 60;

export interface Spot { x: number; z: number; turn: number; size: number; tag: number; hit: V3 }
/** 每一台在島上的位置、朝向、大小；tag 是名牌離中心多遠，hit 是點得到的範圍（半寬、高、半深） */
export const SPOTS: Record<ToolKey, Spot> = {
  gacha: { x: 0, z: -9, turn: 0, size: 1, tag: 7, hit: [5, 18.5, 5] },
  wheel: { x: 23, z: -8, turn: -0.2, size: 1.45, tag: 4.6, hit: [4.6, 13, 2.6] },
  ladder: { x: -24, z: -9, turn: 0.2, size: 1, tag: 4, hit: [7, 10.5, 3.4] },
  ichiban: { x: -14, z: 11.5, turn: 0.14, size: 0.58, tag: 3.8, hit: [4, 7.6, 2.4] },
  dice: { x: 15, z: 9.5, turn: -0.12, size: 0.8, tag: 5.6, hit: [5.8, 3.5, 4.2] },
};
const { gacha: GACHA, wheel: WHEEL, ichiban: STALL } = SPOTS, S = WHEEL.size, I = STALL.size;

/** 機器前方 (x, y, z) 在世界的哪裡 */
export function front(o: Spot, x: number, y: number, z: number): V3 {
  const c = Math.cos(o.turn), s = Math.sin(o.turn);
  return [x * c + z * s + o.x, y, z * c - x * s + o.z];
}

export type ShotKey = "island" | `${ToolKey}:setup` | `${Exclude<ToolKey, "gacha">}:play` | `gacha:${GachaPhase}`;
interface Shot { f: V3; az: number; el: number; w: number; h: number; sway: number; turn?: number; tall?: { w: number; el: number } }
/**
 * f 看哪裡、az／el 從哪邊看（az 0 是正面）、w／h 是要整個放進畫面的大小、sway 是慢慢來回繞的幅度
 * 鍵是 view 或 view:階段
 */
const SHOTS: Record<ShotKey, Shot> = {
  island: { f: [0, 3.4, 1], az: -6, el: 28, w: 74, tall: { w: 58, el: 48 }, h: 42, sway: 0 },
  "wheel:setup": { f: front(WHEEL, 0, 4.3 * S, 0), az: 4, el: 7, w: 7.5 * S, h: 9.5 * S, sway: 20, turn: WHEEL.turn },
  "wheel:play": { f: front(WHEEL, 0, 5.35 * S, 0), az: 0, el: 2, w: 6 * S, h: 6.4 * S, sway: 0, turn: WHEEL.turn },
  "ladder:setup": { f: front(SPOTS.ladder, -1.2, 6.6, 0), az: 4, el: 7, w: 18.5, h: 14.5, sway: 18, turn: SPOTS.ladder.turn },
  // 看哪裡、多寬多高由彈珠台的 frame 給，人多時跟著彈珠走
  "ladder:play": { f: front(SPOTS.ladder, -1.2, 6.6, 0), az: 0, el: 2, w: 18.5, h: 14.5, sway: 0, turn: SPOTS.ladder.turn },
  "ichiban:setup": { f: front(STALL, 0.5 * I, 6.6 * I, 0), az: 4, el: 8, w: 17 * I, h: 14.5 * I, sway: 24, turn: STALL.turn },
  // 從布簾底下看進去，再高布簾就擋到最上排的籤
  "ichiban:play": { f: front(STALL, 0, 6.75 * I, I), az: 0, el: 12, w: 12.6 * I, h: 10.6 * I, sway: 0, turn: STALL.turn },
  "dice:setup": { f: front(SPOTS.dice, 0, 1.4, 0), az: 4, el: 34, w: 13, h: 9.5, sway: 18, turn: SPOTS.dice.turn },
  // 從高處看朝上那一面，盤子四周還看得到島
  "dice:play": { f: front(SPOTS.dice, 0, 1, 0), az: 0, el: 50, w: 12, tall: { w: 12, el: 80 }, h: 8.6, sway: 0, turn: SPOTS.dice.turn },
  "gacha:setup": { f: front(GACHA, 0, 8.9, 1), az: 4, el: 9, w: 16, h: 21, sway: 20, turn: GACHA.turn },
  "gacha:ready": { f: front(GACHA, 0, 8.7, 2), az: 0, el: 8, w: 15, h: 20.5, sway: 0, turn: GACHA.turn },
  "gacha:rolling": { f: front(GACHA, 0, 8.2, 3), az: 0, el: 9, w: 15, h: 20, sway: 0, turn: GACHA.turn },
  "gacha:waiting": { f: front(GACHA, 0, 2.6, 8), az: 0, el: 13, w: 8, h: 8, sway: 0, turn: GACHA.turn },
  "gacha:opening": { f: front(GACHA, 0, 4.3, 9), az: 0, el: 13, w: 7.8, h: 8, sway: 0, turn: GACHA.turn },
  "gacha:revealed": { f: front(GACHA, 0, 4.3, 9), az: 0, el: 13, w: 7.8, h: 8, sway: 0, turn: GACHA.turn },
};
export const sways = (shot: ShotKey) => SHOTS[shot].sway > 0;
export const shotOf = (view: "island" | ToolKey, started: boolean, phase: GachaPhase): ShotKey =>
  view === "island" ? view : !started ? `${view}:setup` : view === "gacha" ? `gacha:${phase}` : `${view}:play`;
/** 換到 next 這個鏡頭要飛多久（毫秒）：換機器最久，扭蛋機的特寫最快 */
export const flightOf = (from: ShotKey | "", next: ShotKey) => {
  const zoom = from.split(":")[0] !== next.split(":")[0];
  return zoom ? 1500 : /^gacha:(waiting|opening|ready)/.test(next) ? 700 : 900;
};

export interface Frame { width: number; height: number; free: Insets }
/** 彈珠台自己決定要框哪裡（台座的座標） */
export interface Focus { x: number; y: number; z: number; w: number; h: number }
export const openWidth = ({ width, free }: Frame) => width - free.left - free.right;
export const openHeight = ({ height, free }: Frame) => height - free.top - free.bottom;

/** t 是秒；still 是減少動態。focus 是彈珠台要框的範圍（只有 ladder:play 用） */
export function goalOf(shot: ShotKey, t: number, still: boolean, frame: Frame, focus: Focus | null = null): Orbit {
  const { width, height, free } = frame, fw = Math.max(80, openWidth(frame)), fh = Math.max(80, openHeight(frame));
  let s = SHOTS[shot];
  if (shot === "ladder:play" && focus) s = { ...s, w: focus.w, h: focus.h, f: front(SPOTS.ladder, focus.x, 0.3 + focus.y, focus.z) };
  // 直立的手機寬度不夠：島的兩側出畫面機器才夠大，從高一點看前後兩排才分得開
  const { w, el } = fh > fw && s.tall ? s.tall : s;
  return {
    f: s.f, el: el * DEG, az: (s.az + (still ? 0 : Math.sin(t * 0.22) * s.sway)) * DEG + (s.turn ?? 0),
    d: Math.max((s.h * height) / fh, (w * height) / fw) / 2 / HALF_FOV,
    ox: (free.right - free.left) / 2 / width, oy: (free.bottom - free.top) / 2 / height,
  };
}
export const blend = (a: Orbit, b: Orbit, k: number): Orbit => ({
  f: [mix(a.f[0], b.f[0], k), mix(a.f[1], b.f[1], k), mix(a.f[2], b.f[2], k)],
  az: mix(a.az, b.az, k), el: mix(a.el, b.el, k), d: Math.exp(mix(Math.log(a.d), Math.log(b.d), k)), ox: mix(a.ox, b.ox, k), oy: mix(a.oy, b.oy, k),
});
/** 拿下來的籤在畫面上多寬（px）；1280 起左邊有獎項卡，票不鑽到底下 */
export function ticketWidth(frame: Frame) {
  const fw = openWidth(frame), fh = openHeight(frame);
  return Math.min(fw * (fw > fh ? 0.62 : 0.84), fh * 1.35, frame.width < 1280 ? fw : frame.width - 600);
}

/** 投影子的太陽：平常罩住整座島；人多時彈珠台縮得很小，看它時影子只算它附近才夠細 */
export function sunOf(shot: ShotKey): { position: V3; target: V3; camera: { left: number; right: number; top: number; bottom: number } } {
  const close = shot === "ladder:play", target: V3 = close ? [SPOTS.ladder.x, 0, SPOTS.ladder.z] : [0, 0, 0];
  return { target, position: [target[0] - 22, 46, target[2] + 34], camera: close ? { left: -13, right: 13, top: 13, bottom: -13 } : { left: -44, right: 44, top: 36, bottom: -34 } };
}

/** 名牌擺在機器前面的哪裡（世界座標） */
export const tagAt = (key: ToolKey, { width, height }: { width: number; height: number }): V3 => front(SPOTS[key], 0, 0.3, SPOTS[key].tag + (height > width ? 1.5 : 0));

/** 這條視線最先碰到哪一台 */
export function pickMachine(from: V3, dir: V3): ToolKey | null {
  let best: ToolKey | null = null, near = Infinity;
  for (const key of Object.keys(SPOTS) as ToolKey[]) {
    const { x, z, hit: [w, h, d] } = SPOTS[key], lo = [x - w, 0, z - d], hi = [x + w, h, z + d];
    let t0 = -Infinity, t1 = Infinity;
    for (let k = 0; k < 3; k++) {
      const a = (lo[k] - from[k]) / dir[k], b = (hi[k] - from[k]) / dir[k];
      t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    }
    const t = t0 >= 0 ? t0 : t1;
    if (t1 >= t0 && t >= 0 && t < near) { near = t; best = key; }
  }
  return best;
}

/** 抽一顆演到第幾秒（扭蛋機 pose 的時間軸）；ms 是這個階段過了多久 */
export function drawTime(phase: GachaPhase, ms: number, still: boolean) {
  const s = ms / 1000;
  if (phase === "rolling") return still ? 1.75 : Math.min(1.75, s);
  if (phase === "waiting") return 1.75;
  if (phase === "opening") return still ? 3.2 : Math.min(3.2, 1.85 + s);
  return 3.2;
}
/** 等人打開時每 1.8 秒晃一下 */
export function wobbleAt(ms: number) {
  const w = ((ms / 1000) % 1.8) / 0.45;
  return w < 1 ? Math.sin(w * Math.PI * 4) * 0.14 * (1 - w) : 0;
}
/** 轉旋鈕時球被攪動的力道 */
export const stirAt = (ms: number) => (ms < 900 ? Math.sin((ms / 900) * Math.PI) : 0);

/** 盤面半徑 */
export const WHEEL_R = 2.7;
/** 轉盤：一推就走，尾段拖很長 */
export interface Spin { from: number; to: number; at: number; ms: number }
export function spinAt({ from, to, at, ms }: Spin, now: number) {
  const k = ms ? clamp((now - at) / ms) : 1;
  return k === 1 ? to : mix(from, to, 1 - (1 - k) ** 3.6);
}
/** 指針被最近的小柱往右推多少（弧度）；過了就彈回來 */
export function flickAt(deg: number, count: number) {
  const gap = 360 / count, near = ((((deg + gap / 2) % gap) + gap) % gap) - gap / 2, x = near * DEG * WHEEL_R * 0.93;
  return x > -0.08 && x < 0.22 ? (x + 0.08) * 1.5 : 0;
}
/** 第 i 根小柱的位置 */
export const pegAt = (i: number, count: number): V3 => { const a = (i / count) * Math.PI * 2; return [Math.sin(a) * WHEEL_R * 0.93, Math.cos(a) * WHEEL_R * 0.93, 0.26]; };
