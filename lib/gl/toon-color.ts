// 執行時才知道的顏色（玩家自己選的）做成三色平塗的材質：公式照 components/cannon/toon.js 的 mat()，
// 頂面亮一點、右面暗一點，HSL 在線性色彩空間算（three.js 的 Color.offsetHSL 就是這樣）。toon-color.test.ts 對照 three.js。
import type { V3 } from "./math";
import type { ToonMat } from "./renderer";

/** #rrggbb → 線性 RGB（three.js 的 new Color(hex)） */
export function linear(hex: string): V3 {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c < 0.04045 ? c * 0.0773993808 : (c * 0.9478672986 + 0.0521327014) ** 2.4; }) as V3;
}
const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** three.js 的 Color.offsetHSL */
export function offsetHSL([r, g, b]: V3, dh: number, ds: number, dl: number): V3 {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), mid = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = mid <= 0.5 ? d / (max + min) : d / (2 - max - min);
    h = (max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6;
  }
  h = (((h + dh) % 1) + 1) % 1; s = clamp(s + ds);
  const l = clamp(mid + dl);
  if (!s) return [l, l, l];
  const p = l <= 0.5 ? l * (1 + s) : l + s - l * s, q = 2 * l - p;
  const at = (t: number) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? q + (p - q) * 6 * t : t < 1 / 2 ? p : t < 2 / 3 ? q + (p - q) * 6 * (2 / 3 - t) : q; };
  return [at(h + 1 / 3), at(h), at(h - 1 / 3)];
}
/** 三色平塗的材質：只給底色，頂面與右面自動算 */
export function toonOf(hex: string, like: ToonMat): ToonMat {
  const base = linear(hex);
  return { ...like, left: base, top: offsetHSL(base, 0, -0.03, 0.09), right: offsetHSL(base, 0, 0.02, -0.11) };
}
