// 勇者大冒險的位置與時間：站位、步道、待機巡覽的鏡頭路線、走路與出招的節奏。
// three.js 版（engine.js、valley.js、combat.js）與自己的引擎（components/quest-lite/）共用，所以不能 import three。
import { arc, CurvePath, line, loop, type P2 } from "@/lib/gl/curve";
import type { Weapon } from "@/lib/quest/game";
import type { BOSS, MONSTERS } from "./foes";

export type FoeKey = (typeof MONSTERS)[number]["key"] | typeof BOSS.key;
type XYZ = [number, number, number];

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
export const outBack = (x: number) => { const k = clamp(x) - 1; return 1 + 2.2 * k ** 3 + 1.2 * k ** 2; };

// 方島以 x 向右、z 向前。站位和鏡頭一起排，讓遊玩時也能看見下一個地標。
export const summit: XYZ = [-3, 2, -11];
/** 交戰點 at、偽裝位置 hide、玩家站位 stop [x, z]。每段腳步沿著下方的弧形步道 */
export const stations: Record<FoeKey, { at: XYZ; hide?: XYZ; stop: [number, number]; height: number; width: number }> = {
  crab: { at: [-9.4, 0, 11], hide: [-10.35, 0, 9.5], stop: [-13, 11], height: 2.13, width: 4.3 },
  sheep: { at: [-5.63, 0.18, 11], hide: [-8.42, 0, 13.56], stop: [-9.48, 11], height: 2.82, width: 3.86 },
  tree: { at: [-2, 0, 7], hide: [-2.7, 0, 5.5], stop: [-3.2, 11], height: 3.02, width: 3.6 },
  wheel: { at: [6, 0, 7], hide: [10.5, -0.35, 5.51], stop: [1.85, 7], height: 2.5, width: 3.62 },
  pebble: { at: [3.6, 0, 2.2], hide: [2.7, 0, 1.3], stop: [6, 5.5], height: 2.46, width: 3.44 },
  gate: { at: [6, 2, -5.39], hide: [6, 2, -6.5], stop: [6, -0.2], height: 3.77, width: 4.2 },
  giant: { at: summit, stop: [6, -4.47], height: 12, width: 15.3 },
};

/** 起點到第一個轉角：車站月台旁，也是第一人稱鏡頭的路線（[x, z]） */
export const platform = [[-14.6, 14.4], [-14.6, 11]];

/** 步道和鏡頭走同一條中線。格點前後各退一個半徑，用相切的四分之一圓接起來。點是 [x, z]，曲線上的 y 就是 z */
export function rounded(points: number[][], radius = 1.18) {
  const at = points.map(([x, y]): P2 => ({ x, y }));
  const unit = (from: P2, to: P2): P2 => { const x = to.x - from.x, y = to.y - from.y, l = Math.sqrt(x * x + y * y) || 1; return { x: x / l, y: y / l }; };
  const step = (p: P2, d: P2): P2 => ({ x: p.x + d.x * radius, y: p.y + d.y * radius });
  const curves = [];
  let cursor = at[0];
  for (let i = 1; i < at.length - 1; i++) {
    const corner = at[i], back = unit(corner, at[i - 1]), out = unit(corner, at[i + 1]);
    const entry = step(corner, back), center = step(entry, out);
    const turn = out.x * back.y - out.y * back.x;
    curves.push(line(cursor, entry), arc(center.x, center.y, radius, Math.atan2(-out.y, -out.x), (turn * Math.PI) / 2));
    cursor = step(corner, out);
  }
  curves.push(line(cursor, at.at(-1)!));
  return new CurvePath(curves);
}

export const riverside = [[-2, 11], [-2, 7], [6, 7]];
export const hillside = [[6, 4], [3.6, 4], [3.6, 1], [6, 1]];
const { crab, sheep, tree, wheel, pebble, gate, giant } = stations;
const walks = {
  crab: rounded([...platform, crab.stop]),
  sheep: rounded([crab.stop, sheep.stop]),
  tree: rounded([sheep.stop, tree.stop]),
  bridge: rounded([crab.stop, tree.stop]),
  wheel: rounded([tree.stop, ...riverside.slice(0, 2), wheel.stop]),
  pebble: rounded([wheel.stop, riverside[2], pebble.stop]),
  gate: rounded([pebble.stop, ...hillside, gate.stop]),
  giant: rounded([gate.stop, giant.stop]),
};
/** 走到這隻怪面前的路；short 是 3 關的路線 */
export function approach(key: FoeKey, short: boolean) {
  if (short && key === "tree") return walks.bridge;
  return key === "giant" && short ? walks.pebble : walks[key];
}

/** 走一趟：路線、終點、站定後面向怪物的角度、要走多久 */
export function route(key: FoeKey, short: boolean) {
  const path = approach(key, short), length = path.getLength(), end = path.getPoint(1), { at } = stations[key];
  return { path, length, end, az: Math.atan2(end.x - at[0], end.y - at[2]), walk: key === "crab" ? 4100 : 480 + length * 405 };
}
/** 長段不再加速衝刺。前後各一小段等加減速，中段勻速，過橋和轉彎維持步頻 */
export function distanceFraction(ms: number, duration: number) {
  const t = Math.min(ms, duration), ramp = 440;
  const remaining = duration - t;
  if (t < ramp) return t * t / (2 * ramp * (duration - ramp));
  if (remaining < ramp) return 1 - remaining * remaining / (2 * ramp * (duration - ramp));
  return (t - ramp / 2) / (duration - ramp);
}
/** 玩家的眼高、小怪跳上步道要多久、巨人站起來要多久 */
export const EYE = 1.44, LEAP_MS = 395, RISE_MS = 940;

// 待機時同步移動鏡位和視線，從小火車掠過河橋、水磨坊和瀑布，再帶到沉睡的巨人。
export const dolly = loop([
  [-3, 7.3, 25], [6, 7.6, 22], [16, 9, 17.5], [15, 9, 7.5],
  [5, 8.5, 4.8], [-5, 8, 6.5], [-11, 11, 14], [-11, 10, 23],
], 0.42);
export const focusPath = loop([
  [-12, 1.25, 13], [-5, 1.1, 8.5], [7.5, 1.6, 4.6], [7.4, 3, -7],
  [-2, 4.45, -10], [-4, 4.35, -9], [-5, 1.8, 0], [-10.5, 1, 11],
], 0.42);
export const PANORAMA_SECONDS = 52;

const WINDUP: Record<Weapon, number> = { light: 265, ice: 440, heavy: 620, thunder: 520 };
/** 按下答案到打中要多久：答對照招式，答錯是怪物反擊。改了要重做 public/sounds/quest-*.mp3 */
export const contactTime = (weapon: Weapon, correct: boolean, boss: boolean) => (correct ? WINDUP[weapon] : boss ? 595 : 325);

/** 場景用的亂數：兩版從同一個 seed、照同樣的順序抽，碎片才會飛得一樣 */
export function dice(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
export const SEED = 271;
