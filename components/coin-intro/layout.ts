// 認識新臺幣的展場怎麼擺：畫框、展台、燈、人、鏡頭與按鈕的位置。
// three.js 版（place.js）與自己的引擎（components/coin-intro-lite/）共用，不引入 three.js。地面 y=0、正面朝 +z，人 3.2 高。
import { MONEY as SIZE } from "@/components/coin/money-size";
import { MONEY, isBill } from "@/lib/coin/introduction";
import type { V3 } from "@/lib/gl/math";

type V2 = [number, number];
/** 牆上、地上的一塊：[中心 x, 中心, 半寬, 半高] */
type Patch = [number, number, number, number];

/** 硬幣照真的直徑、鈔票照真的長度（mm）；兩邊各用各的比例，硬幣才看得清楚 */
const MM: Record<number, number> = { 1: 20, 5: 22, 10: 26, 50: 28, 100: 145, 200: 150, 500: 155, 1000: 160, 2000: 165 }, COIN = 4.1 / 28, BILL = 4.4 / 70;
/** 裱在框裡的鈔票要平，兩端不翹 */
const NOTE_FLAT = 0.2;
/** 牆面的 z、展台的 z 與高度；金框多寬、畫框外緣到鈔票多寬（金框＋襯紙）；翻一面幾秒 */
export const WALL = -5, STAND_Z = 4.4, STAND = 1.8, GILT = 0.5, EDGE = GILT + 0.26, FLIP = 0.8;
/** 面額牌：掛在畫框下緣（bill）、展台正面（coin），底下墊一塊大一圈的銅片 */
export const PLATE = { h: 1.06, bill: { w: 3.3, y: 0, z: 0.5 }, coin: { w: 3, y: STAND / 2 - 0.12, z: 1.5 }, ahead: 0.08 }, BRASS = { rim: 0.3, h: 1.34, d: 0.14 };
/** 展台由下往上兩塊 [寬, 高, 深, 中心高度]，與夾住硬幣的兩個金座 */
export const PLINTH = [[3.9, STAND - 0.3, 2.9, STAND / 2 - 0.15], [4.3, 0.3, 3.3, STAND - 0.15]], CLIP = { size: [0.4, 0.5, 0.8] as V3, x: 0.3, y: STAND + 0.25 };
/** 踢腳板 [寬, 高, 深]、軌道 [寬, 高, 深]；燈頭：兩截鐵的（上半徑、下半徑、長、中心高度）、一顆壓扁的燈泡、一根吊桿（半徑、長） */
export const SKIRTING: V3 = [160, 0.55, 0.22], TRACK: V3 = [160, 0.26, 0.42];
export const HEAD = { iron: [[0.44, 0.58, 1.3, 0], [0.62, 0.62, 0.16, -0.68]], bulb: { r: 0.46, flat: 0.62, y: -0.74 }, rod: { r: 0.09, h: 0.9 } };
/** 最下面那排畫的高度、兩排隔多遠 */
const FIRST = 8.75, PITCH = 6.85;
/** 每一排掛哪幾張（從下往上）、燈在軌道上的 x（跟 rows 同一個順序）；直的螢幕一排兩張，鈔票才夠大 */
const HANG = {
  wide: { rows: [[100, 200, 500], [1000, 2000]], lamps: [-11.8, 0, 11.8, -6, 6], gap: 1.9, coins: 9.5, view: 39.5 },
  tall: { rows: [[100, 200], [500, 1000], [2000]], lamps: [-9.4, 9.4, -4.4, 4.4, 0], gap: 1.1, coins: 5.9, view: 25.2 },
};

export interface Piece { value: number; bill: boolean; /** 掛在牆上、站在展台上的位置（鈔票是框的中心） */ x: number; y: number; z: number; w: number; h: number; /** 模型放大幾倍；thin：厚度與翹起再乘上去 */ scale: number; thin: number }
/** 看展的人。turn：0 面向 +x，90 度背對鏡頭（看牆）。coat、scarf、cap 是季節配色 people 的鍵 */
export interface Guest { at: V3; turn: number; coat: string; scarf: string; skin: string; cap: string; size?: number; pose?: "up" }
/** 鏡頭：對著 f、把 w × h 框進畫面，仰角 el、方位角 az（度） */
export interface Shot { f: V3; w: number; h: number; el: number; az: number }

/** @param tall 直的螢幕 */
export function introLayout(tall: boolean) {
  const { rows, lamps, gap, coins, view } = HANG[tall ? "tall" : "wide"], UP = Math.PI / 2;
  const spot = new Map<number, V2>(MONEY.filter((v) => !isBill(v.value)).map(({ value }, i) => [value, [(i - 1.5) * coins, STAND]]));
  rows.forEach((row, i) => {
    const wides = row.map((v) => MM[v] * BILL + EDGE * 2), all = wides.reduce((a, b) => a + b, 0) + gap * (row.length - 1);
    let x = -all / 2;
    row.forEach((v, k) => { spot.set(v, [x + wides[k] / 2, FIRST + i * PITCH]); x += wides[k] + gap; });
  });
  const at = (v: number) => spot.get(v)!, bills = rows.flat(), stands = [1, 5, 10, 50];
  const half = (v: number) => (MM[v] * BILL) / 2 + EDGE, HALF = 2.2 + EDGE;
  const lampY = FIRST + (rows.length - 1) * PITCH + HALF + 1.45, lampZ = WALL + 3.4;

  const pieces = MONEY.map(({ value }): Piece => {
    const bill = isBill(value), [x, y] = at(value), scale = (MM[value] * (bill ? BILL : COIN)) / SIZE[value].w, w = SIZE[value].w * scale, h = SIZE[value].h * scale;
    return { value, bill, x, y: bill ? y : STAND + 0.16 + h / 2, z: bill ? WALL : STAND_Z, w, h, scale, thin: bill ? NOTE_FLAT : 1 };
  });

  const wall = {
    lights: bills.map((v): Patch => [at(v)[0], at(v)[1] - 0.2, half(v) + 2.5, HALF + 2.1]),
    lamps: lamps.map((x): V2 => [x * 1.03, lampY + 0.1]),
    shades: bills.map((v): Patch => [at(v)[0], at(v)[1] - 0.75, half(v) - 0.25, HALF - 0.1]),
  };
  const mates: Patch[] = tall ? [[-5.9, 16.6, 1, 0.6], [5.9, 16.6, 1, 0.6]] : [[-9.5, 11.4, 1, 0.6], [7.5, 11.4, 1, 0.6], [9.5, 11.2, 0.8, 0.5]];
  const floor = {
    lights: stands.map((v): Patch => [at(v)[0], STAND_Z + 0.2, tall ? 3.7 : 5, 3.9]),
    // shader 裡的個數寫死（look.ts 的 FLOOR_COUNT）：少一個人就補一塊在畫面外的
    shades: [...stands.map((v): Patch => [at(v)[0], STAND_Z - 0.5, 1.9, 1.5]), ...mates, ...(tall ? [[0, -900, 0, 0] as Patch] : [])],
  };
  /** 燈頭的位置，與燈口朝哪（還沒正規化） */
  const heads = bills.map((v, i) => ({ at: [lamps[i], lampY + 0.35, lampZ] as V3, aim: [(at(v)[0] - lamps[i]) * 0.5, at(v)[1] - lampY - 1.5, WALL - lampZ] as V3 }));

  const guests: Guest[] = tall
    ? [
      { at: [-5.9, 0, 17], turn: UP - 0.3, coat: "blue", scarf: "red", skin: "#e2aa84", cap: "yellow" },
      { at: [5.9, 0, 17], turn: UP + 0.3, coat: "red", scarf: "cream", skin: "#a66f4c", cap: "forest" },
    ]
    : [
      { at: [-9.5, 0, 11.6], turn: UP - 0.3, coat: "blue", scarf: "red", skin: "#e2aa84", cap: "yellow" },
      { at: [7.5, 0, 11.6], turn: UP + 0.3, coat: "red", scarf: "cream", skin: "#a66f4c", cap: "forest" },
      { at: [9.5, 0, 11.4], turn: UP + 0.4, coat: "orange", scarf: "forest", skin: "#a66f4c", cap: "night", size: 0.74, pose: "up" },
    ];

  const shots: Record<string, Shot> = { all: { f: [0, (lampY - 0.9) / 2, 0], w: view, h: lampY + 2.9, el: tall ? 8 : 5, az: 0 } };
  /** 按鈕在 3D 裡的框 */
  const boxes: { key: string; min: V3; max: V3 }[] = [];
  for (const p of pieces) {
    const edge = p.bill ? EDGE : 0, low = p.bill ? p.y - p.h / 2 - edge - 0.7 : 0, high = p.y + p.h / 2 + edge, near = p.bill ? WALL + 0.5 : p.z;
    // 畫正對著看，框才是正的；硬幣從外側往下看，看得到厚度，後面也不會疊到畫框
    shots[p.value] = { f: [p.x, (low + high) / 2, near], w: p.w + (p.bill ? EDGE * 2 + 1.2 : 2), h: high - low + 0.9, el: p.bill ? 0 : 18, az: p.bill ? 0 : Math.sign(p.x) * 9 };
    const reach = Math.max(p.w / 2 + edge, 2);
    boxes.push({ key: String(p.value), min: [p.x - reach, low, near], max: [p.x + reach, high, near + 0.2] });
  }
  return { bills, stands, pieces, wall, floor, heads, lampY, lampZ, guests, shots, boxes };
}
export type IntroLayout = ReturnType<typeof introLayout>;

/** 翻到 angle、浮起 lift（0–1）時，展品與轉軸在哪：轉半圈要掃過半個寬，鈔票往前離開畫框、硬幣往上離開展台，轉完再放回去 */
export function pieceAt(p: Piece, angle: number, lift: number) {
  const out = Math.abs(Math.sin(angle));
  return p.bill ? { z: p.z + lift * 0.7, pivotY: 0, pivotZ: 0.14 + out * (p.w / 2 + 0.5) } : { z: p.z, pivotY: lift * 0.42 + out * 0.9, pivotZ: 0 };
}

/** 第 i 盞燈什麼時候亮（秒）：一進來一盞一盞亮 */
export const lampAt = (i: number) => 0.25 + i * 0.09;
/** 這盞燈該多亮：看某一件時別的燈轉暗，指到的那盞再亮一點 */
export const lampFor = (value: number, looking: number | null, hover: number | null) => (looking === null ? (hover === value ? 1 : 0.88) : looking === value ? 1 : 0.3);
