// 首頁的六套配色：形狀共用，換配色只改顏色（three.js 版是整座重蓋）。
// 顏色表由 scripts/launcher/home-themes.mjs 匯出：每一套一串六位色碼，照材質的順序接起來；tints 是「第一套的顏色 → 這一套的顏色」。
import type { ThemeKey } from "@/components/home/theme-key";
import type { V3 } from "@/lib/gl/math";
import type { Mat } from "@/lib/gl/renderer";

type Hexes = Record<ThemeKey, string>;
/** tints 分組：items 扭蛋、folk 小人、flock 方塊、runner 逃跑的人偶 */
export type TintGroup = "items" | "folk" | "flock" | "runner";
export interface ThemeTable { base: ThemeKey; mats: Hexes; tints: Partial<Record<TintGroup, Hexes>>; shadow?: Record<ThemeKey, V3> }
type Colours = Float32Array | number[];

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const srgb = (v: number) => Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255);
const byte = (hex: string, i: number) => parseInt(hex.slice(i * 2, i * 2 + 2), 16);
const coloursOf = (m: Mat): Colours[] => (m.k === "toon" ? [m.top, m.left, m.right, ...(m.checker ? [m.checker] : [])] : m.k === "basic" || m.k === "lambert" ? [m.color] : []);
/** 第一套的顏色（0xrrggbb）是表裡的第幾個 */
const indexOf = (hexes: Hexes, base: ThemeKey) => { const from = hexes[base]; return new Map(Array.from({ length: from.length / 6 }, (_, i) => [parseInt(from.slice(i * 6, i * 6 + 6), 16), i])); };

/** 淡過去多久（秒）：跟 three.js 版換場景的淡入一樣 */
const FADE = 0.3;

export function createPalette(first: ThemeKey, setShadow: (color: V3) => void) {
  /** 一個會換的顏色：在哪個陣列的第幾格、每一套是什麼；exact 是檔案裡原本的值（第一套直接用，不經過色碼） */
  interface Slot { to: Colours; at: number; hex: Record<ThemeKey, string>; i: number; base: ThemeKey; exact: V3; from: V3; touch?: () => void }
  const slots: Slot[] = [];
  let theme = first, left = 0, shadow: ThemeTable["shadow"], shade: V3 = [1, 1, 1], shadeFrom: V3 = shade;
  const goal = (s: Slot): V3 => (theme === s.base ? s.exact : [0, 1, 2].map((c) => linear(byte(s.hex[theme], s.i * 3 + c) / 255)) as V3);
  const put = (s: Slot, k: number) => { const g = goal(s); for (let c = 0; c < 3; c++) s.to[s.at + c] = s.from[c] + (g[c] - s.from[c]) * k; s.touch?.(); };
  function add(to: Colours, at: number, hex: Record<ThemeKey, string>, i: number, base: ThemeKey, touch?: () => void) {
    const exact: V3 = [to[at], to[at + 1], to[at + 2]], slot: Slot = { to, at, hex, i, base, exact, from: exact, touch };
    slots.push(slot);
    if (theme !== base) put(slot, 1);
  }
  function setLook(k: number) { if (!shadow) return; const g = shadow[theme]; shade = [0, 1, 2].map((c) => shadeFrom[c] + (g[c] - shadeFrom[c]) * k) as V3; setShadow(shade); }

  return {
    /** 場景檔的材質到了：直接是現在這套的顏色 */
    mats(mats: Mat[], table: ThemeTable) { let i = 0; for (const m of mats) for (const c of coloursOf(m)) add(c, 0, table.mats, i++, table.base); },
    /** 每一份各自的顏色（線性的 rgb 一個接一個）；touch：改了要重新上傳 */
    tints(colours: Colours, table: ThemeTable, group: TintGroup, touch?: () => void) {
      const hexes = table.tints[group]!, index = indexOf(hexes, table.base);
      for (let at = 0; at < colours.length; at += 3) {
        const i = index.get((srgb(colours[at]) << 16) | (srgb(colours[at + 1]) << 8) | srgb(colours[at + 2]));
        if (i !== undefined) add(colours, at, hexes, i, table.base, touch);
      }
    },
    /** 影子的顏色 */
    shadow(table: ThemeTable) { shadow = table.shadow; setLook(1); },
    get theme() { return theme; },
    show(next: ThemeKey, now = false) {
      if (next === theme) return;
      for (const s of slots) s.from = [s.to[s.at], s.to[s.at + 1], s.to[s.at + 2]];
      shadeFrom = shade; theme = next; left = now ? 0 : FADE;
      if (now) { for (const s of slots) put(s, 1); setLook(1); }
    },
    /** 每格：換到一半就往前走 */
    step(dt: number) {
      if (left <= 0) return;
      left = Math.max(0, left - dt);
      const u = 1 - left / FADE, k = u * u * (3 - 2 * u);
      for (const s of slots) put(s, k);
      setLook(k);
    },
  };
}

/** 頂點色（sRGB 的 u8 rgba，逃跑的人偶）：回傳某一套的顏色 */
export function dyeBytes(base: Uint8Array, table: ThemeTable, theme: ThemeKey) {
  const hexes = table.tints.runner!, index = indexOf(hexes, table.base), hex = hexes[theme], out = base.slice();
  for (let at = 0; at < base.length; at += 4) {
    const i = index.get((base[at] << 16) | (base[at + 1] << 8) | base[at + 2]);
    if (i !== undefined) for (let c = 0; c < 3; c++) out[at + c] = byte(hex, i * 3 + c);
  }
  return out;
}
