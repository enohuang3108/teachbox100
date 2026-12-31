// 大富翁島的版面與鏡頭：three.js 版（island.js）與自己的引擎（components/monopoly-lite/worker.ts）讀同一份，兩邊才長得一樣。
// 只有數字，不碰 three.js。
import { orbitDir } from "@/lib/gl/orbit";
import type { V3 } from "@/lib/gl/math";
import { BOARD } from "@/lib/monopoly/board";
import { tilePos } from "./tile-pos";

const DEG = Math.PI / 180;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** 一格多寬；棋盤 12×7 格，中心在原點。TOP 是格子上緣的高度，棋子站的地方 */
export const T = 3.5, TOP = 0.96;
export const CELLS = BOARD.map((_, i) => { const { row, col } = tilePos(i); return { x: (col - 6.5) * T, z: (row - 4) * T }; });
/** 從格子往棋盤中央的方向，房子蓋在那一側 */
export const INWARD: [number, number][] = BOARD.map((_, i) => (i <= 11 ? [0, 1] : i <= 17 ? [-1, 0] : i <= 28 ? [0, -1] : [1, 0]));
/** 開始後要整個放進畫面的範圍，與中央給玩家資訊和骰子的範圍（半寬、半深） */
const RING = [6 * T + 0.45, 3.5 * T + 0.45];
export const CENTER = [5 * T - 2.5, 2.5 * T - 2.3];
/** 走一格幾秒、按開始後鏡頭飛多久（毫秒） */
export const HOP = 0.2, FLY = 1600;
/** 開始後從正上方看，棋盤不傾斜。差 0.1 度是為了讓鏡頭還分得出哪邊是上 */
const STRAIGHT = 89.9 * DEG;
/** 視角一半的正切：繞島時廣一點，遊戲時用長鏡頭，遠近的格子才差不多大 */
const WIDE = Math.tan(13 * DEG), LONG = Math.tan(6.5 * DEG);

export interface Insets { top: number; right: number; bottom: number; left: number }
/** 看哪裡 f、從哪邊看 az、仰角 el、多遠 d、視角一半的正切 lens；ox、oy 是畫面中心往哪邊偏（畫面寬高的比例） */
export interface View { f: V3; az: number; el: number; d: number; lens: number }
export interface Pose extends View { ox: number; oy: number }

/**
 * 設定頁繞島一圈，一路不停：[看哪裡 x, y, z, 從哪邊看（0 正面）, 仰角, 多遠]
 * 起點的棋子 → 沿著上排 → 101 → 熱氣球與燈塔 → 右下角 → 中央的骰子 → 沿著下排 → 全景 → 回起點
 */
const STOPS = [
  [-18, 1.6, -9, 20, 26, 26],
  [-9, 1, -9.5, 10, 34, 30],
  [-5.5, 7, -4, -12, 17, 52],
  [3, 6.6, -4, -26, 19, 50],
  [13, 3, -4, -14, 26, 34],
  [17, 1, 5, 10, 34, 32],
  [4, 1.2, 4, 22, 30, 32],
  [-9, 1, 8, 14, 36, 30],
  [-5, 1, 2, -8, 34, 70],
  [-2, 1, 0, -14, 36, 88],
  [-12, 1.4, -4, 2, 32, 48],
];
export const OVERVIEW = 9;
/** 每秒走「鏡頭距離的幾成」：照距離算，拉近時畫面才不會突然變快 */
const SPEED = 0.085;
const stopAt = (i: number) => { const [x, y, z, az, el, d] = STOPS[((i % STOPS.length) + STOPS.length) % STOPS.length]; return [x, y, z, az * DEG, el * DEG, Math.log(d)]; };
export function tourAt(u: number): View {
  const i = Math.floor(u), k = u - i, [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(stopAt);
  const [x, y, z, az, el, far] = b.map((p, n) => p + 0.5 * k * (c[n] - a[n] + k * (2 * a[n] - 5 * p + 4 * c[n] - d[n] + k * (3 * (p - c[n]) + d[n] - a[n]))));
  return { f: [x, y, z], az, el, d: Math.exp(far), lens: WIDE };
}
export const eyeOf = (p: View): V3 => { const d = orbitDir(p.az, p.el); return [d[0] * p.d + p.f[0], d[1] * p.d + p.f[1], d[2] * p.d + p.f[2]]; };
const apart = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export function advance(u: number, dt: number) {
  const here = tourAt(u), next = tourAt(u + 0.01);
  return (u + (dt * SPEED * 0.01 * here.d) / (apart(eyeOf(here), eyeOf(next)) + apart(here.f, next.f))) % STOPS.length;
}

/** 同一格有 n 顆棋子時，第 i 顆站哪裡、多大。flat：從正上方看、棋子躺平，放在格子正中間，上下的地名與價錢才看得到 */
export function slot(i: number, n: number, flat: boolean) {
  const cols = Math.ceil(Math.sqrt(n * 1.2)), rows = Math.ceil(n / cols), row = Math.floor(i / cols), inRow = row === rows - 1 ? n - row * cols : cols;
  return { x: ((i % cols) - (inRow - 1) / 2) * (2.9 / cols), z: (flat ? 0.05 : n === 1 ? 0.9 : 0.5) + (row - (rows - 1) / 2) * ((flat ? 1.8 : 2.1) / rows), s: n === 1 ? 0.84 : Math.min(0.68, 1.6 / cols) };
}

/** 房子靠棋盤中央那側排開：一格的 n 棟裡第 i 棟，相對格子中心的 x、z */
export function houseAt(tile: number, i: number, n: number, hotel: boolean) {
  const [ix, iz] = INWARD[tile], gap = hotel ? 3.3 : 2.7, side = (i - (n - 1) / 2) * 1.35;
  return { x: ix * gap + (ix ? 0 : side), z: iz * gap + (ix ? side : 0) };
}

export interface Frame { width: number; height: number; free: Insets }
/** 棋盤要不要轉 90 度：直拿的手機格子才夠大 */
export const standing = (width: number, height: number) => width / height < 0.8;

/** 整個棋盤剛好放進空著的範圍。turn 是棋盤轉了多少（直拿時 -90 度） */
export function playPose({ width, height, free }: Frame, upright: boolean, turn: number): View {
  const fw = Math.max(80, width - free.left - free.right), fh = Math.max(80, height - free.top - free.bottom), az = turn, el = STRAIGHT;
  const [a, b] = upright ? [RING[1], RING[0]] : RING;
  const right: V3 = [Math.cos(az), 0, -Math.sin(az)], near: V3 = [Math.sin(az), 0, Math.cos(az)], dir = orbitDir(az, el);
  const up: V3 = [dir[1] * right[2] - dir[2] * right[1], dir[2] * right[0] - dir[0] * right[2], dir[0] * right[1] - dir[1] * right[0]];
  const dot = (p: V3, q: V3) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  let d = 160, shift = 0;
  for (let i = 0; i < 12; i++) {
    // 四角投影到焦距 1 的畫面，置中再照比例拉遠拉近
    const ys: number[] = [], xs: number[] = [];
    for (const z of [-b, b]) {
      const p: V3 = [near[0] * (z - shift) + right[0] * a, TOP, near[2] * (z - shift) + right[2] * a], depth = d - dot(p, dir);
      xs.push(dot(p, right) / depth); ys.push(dot(p, up) / depth);
    }
    const [far, close] = ys, scale = Math.max(((far - close) * height) / fh, (Math.max(...xs) * 2 * height) / fw) / 2 / LONG;
    shift -= (((far + close) / 2) * d) / Math.sin(el) * 0.9; d *= scale;
  }
  return { f: [near[0] * shift, near[1] * shift, near[2] * shift], az, el, d, lens: LONG };
}
/** 畫面中心扣掉被 UI 蓋住的邊 */
const offsets = (p: View, { width, height, free }: Frame): Pose => ({ ...p, ox: (free.right - free.left) / 2 / width, oy: (free.bottom - free.top) / 2 / height });
/** 鏡頭現在該在哪：繞島（u 是走到第幾站）或整個棋盤 */
export function goalPose(frame: Frame, touring: boolean, u: number, upright: boolean, turn: number): Pose {
  if (!touring) return offsets(playPose(frame, upright, turn), frame);
  const p = tourAt(u), fw = Math.max(80, frame.width - frame.free.left - frame.free.right);
  return offsets({ ...p, d: p.d * Math.max(1, (1.25 * frame.height) / fw) }, frame);
}
/** 從 a 飛到 b：方位角走近的那一邊，畫面大小（距離 × 視角）照比例變 */
export function blend(a: Pose, b: Pose, k: number): Pose {
  const spin = Math.atan2(Math.sin(b.az - a.az), Math.cos(b.az - a.az)), lens = mix(a.lens, b.lens, k);
  return {
    f: [mix(a.f[0], b.f[0], k), mix(a.f[1], b.f[1], k), mix(a.f[2], b.f[2], k)],
    az: a.az + spin * k, el: mix(a.el, b.el, k), d: (a.d * a.lens * ((b.d * b.lens) / (a.d * a.lens)) ** k) / lens, lens, ox: mix(a.ox, b.ox, k), oy: mix(a.oy, b.oy, k),
  };
}
/** 立牌面向鏡頭：鏡頭越高越往後仰（lean，弧度），到正上方就整片躺平朝上（lay 0–1） */
export function leanOf(el: number) {
  const high = el / DEG, lay = clamp((high - 64) / 26);
  return { lay, lean: (clamp(high - 22, 0, 42) + lay * 48) * DEG };
}
/** 熱氣球飄在哪；sunk 是佈景收掉多少，氣球往上飛走 */
export const balloonAt = (t: number, sunk: number): V3 => [4.5 + Math.sin(t * 0.3) * 0.8, 12.5 + Math.sin(t * 0.7) * 0.5 + sunk * sunk * 40, -5 + Math.cos(t * 0.25) * 0.8];
/** 新房子長出來：0–1 的進度 → 大小（衝過頭再回來） */
export const growAt = (k: number) => { const q = k - 1; return Math.max(0.001, 1 + 2.7 * q ** 3 + 1.7 * q ** 2); };
/** 中央空地四個角投影到畫面上的座標 → 玩家資訊放的框（取裡面那兩條邊） */
export function centerBox(corners: [number, number][]) {
  const xs = corners.map((q) => q[0]).sort((m, n) => m - n), ys = corners.map((q) => q[1]).sort((m, n) => m - n);
  return { left: xs[1], top: ys[1], width: xs[2] - xs[1], height: ys[2] - ys[1] };
}
export const CENTER_CORNERS: [number, number][] = [[-CENTER[0], -CENTER[1]], [CENTER[0], -CENTER[1]], [-CENTER[0], CENTER[1]], [CENTER[0], CENTER[1]]];
