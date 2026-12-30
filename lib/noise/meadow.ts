/**
 * 草地上的動物怎麼走。佈景的位置也放在這裡：畫面（components/noise/place.js）與測試讀同一份，才測得到「沒穿過樹」。
 * 不碰 three。座標是首頁地景的單位：x 往右、z 往鏡頭，一格 5，羊大約 3 高；草地在 y = 0。
 */

import { legLength, proportions, type AnimalKind } from "@/components/home/islands/animals/proportions";

export type Pt = readonly [x: number, z: number];

/** 溪的中線、寬度、水面高度；木橋跨在溪上，拱起來的高度與長度 */
export const STREAM = { x: -12.5, width: 5, y: -1.25 } as const;
export const BRIDGE = { x: STREAM.x, z: -9, span: 11, width: 4.4, rise: 1.6 } as const;
/** 草地的前緣，下面是低一階的草地 */
export const EDGE = 15;
/** 音量計：前緣那排柵欄，第一根的 x、間距、z */
export const FENCE = { x: -8.4, z: 13, gap: 1.12 } as const;

/** 擋路也擋視線的台地：左、後、寬、深（世界單位）與每一階的高度 */
export const HILLS: { x: number; z: number; w: number; d: number; steps: { x: number; z: number; w: number; d: number; top: number }[] }[] = [
  // 後面正中：第一隻從這裡探頭
  { x: 0, z: -20, w: 15, d: 7.5, steps: [{ x: 0, z: -20, w: 15, d: 7.5, top: 3 }, { x: 1, z: -20, w: 12, d: 4, top: 5.6 }] },
  // 右邊
  { x: 17.5, z: -8, w: 17.5, d: 6, steps: [{ x: 17.5, z: -8, w: 17.5, d: 6, top: 3 }, { x: 19, z: -8, w: 15, d: 3.6, top: 5.8 }] },
  // 左岸，橋的那一頭
  { x: -37.5, z: -11, w: 15, d: 7, steps: [{ x: -37.5, z: -11, w: 15, d: 7, top: 3 }, { x: -37.5, z: -11, w: 13, d: 4, top: 5.8 }] },
  // 右前方，寬螢幕才看得到
  { x: 30, z: 4.5, w: 20, d: 7, steps: [{ x: 30, z: 4.5, w: 20, d: 7, top: 5.6 }] },
];

/** 長在草地上的樹：x、z、大小。動物走的路要離樹幹夠遠 */
export const TREES: readonly (readonly [x: number, z: number, s: number])[] = [
  [19.6, 7.6, 2.3], [23.6, 9.6, 1.9], [17.4, 11, 1.6], [-8.6, -24.6, 1.9], [-19.4, 1.6, 2.2], [-22.6, 6.4, 1.8], [-18.2, 10.4, 1.5], [18.4, -14.6, 2.1],
];
export const ROCKS: readonly (readonly [x: number, z: number, s: number])[] = [
  [-8.6, 10.6, 1.2], [1.4, -10.6, 1.2], [-17.4, -3.2, 1.5], [15.2, 11.2, 1.1], [-25.4, 1.4, 1.3],
];

export type Kind = AnimalKind;

/** 每一種的身體與跑法。長度是自己的單位，乘 scale 才是地景的單位 */
export interface Species {
  swims?: boolean;
  scale: number;
  /** 腿根離地、前後腿離身體中心多遠 */
  hip: number;
  legX: number;
  /** 走路一步跨多遠；一秒走多遠 */
  step: number;
  walk: number;
  /** 逃跑：一秒多遠、一步跨多遠、腳踩在地上的比例、騰空多高、前後起伏多少 */
  run: { speed: number; step: number; duty: number; air: number; rock: number };
  /** 用跳的：平常與逃跑時一跳多遠（地景單位）、多高、在空中幾秒、落地後停幾秒 */
  hop?: Record<"calm" | "flee", { far: number; high: number; air: number; rest: number }>;
  /** 佔多大：前後兩個圓離中心多遠、半徑（地景單位，size 1） */
  body: { half: number; r: number };
}

export const SPECIES: Record<Kind, Species> = {
  sheep: { ...proportions.sheep, step: 0.42, walk: 2.5, run: { speed: 11.5, step: 0.56, duty: 0.3, air: 0.34, rock: 0.15 }, body: { half: 0.72, r: 1.25 } },
  duck: { ...proportions.duck, step: 0, walk: 2.4, run: { speed: 8.5, step: 0, duty: 1, air: 0.55, rock: 0.16 }, body: { half: 0.45, r: 0.7 } },
  rabbit: {
    ...proportions.rabbit, step: 0.2, walk: 2.6, run: { speed: 11, step: 0.3, duty: 0.3, air: 0.5, rock: 0.2 },
    hop: { calm: { far: 1.5, high: 0.55, air: 0.3, rest: 0.3 }, flee: { far: 4.2, high: 1.35, air: 0.32, rest: 0.05 } }, body: { half: 0.4, r: 0.85 },
  },
  pig: { ...proportions.pig, step: 0.3, walk: 2.2, run: { speed: 10, step: 0.42, duty: 0.32, air: 0.2, rock: 0.1 }, body: { half: 0.8, r: 1.15 } },
  fox: { ...proportions.fox, step: 0.42, walk: 3, run: { speed: 13.5, step: 0.68, duty: 0.24, air: 0.42, rock: 0.2 }, body: { half: 1, r: 0.9 } },
  cow: { ...proportions.cow, step: 0.46, walk: 2.1, run: { speed: 9.5, step: 0.62, duty: 0.32, air: 0.3, rock: 0.12 }, body: { half: 1.1, r: 1.4 } },
  deer: { ...proportions.deer, step: 0.6, walk: 3, run: { speed: 14, step: 0.86, duty: 0.22, air: 0.85, rock: 0.16 }, body: { half: 0.95, r: 0.95 } },
  otter: { ...proportions.otter, step: 0, walk: 2.6, run: { speed: 9, step: 0, duty: 1, air: 0.32, rock: 0.1 }, body: { half: 0.56, r: 0.56 } },
  frog: {
    ...proportions.frog, step: 0.15, walk: 2.5, run: { speed: 11, step: 0.24, duty: 0.3, air: 0.6, rock: 0.22 },
    hop: { calm: { far: 1.5, high: 0.7, air: 0.3, rest: 0.3 }, flee: { far: 4.2, high: 1.6, air: 0.32, rest: 0.05 } }, body: { half: 0.36, r: 0.76 },
  },
  squirrel: {
    ...proportions.squirrel, step: 0.18, walk: 2.8, run: { speed: 11, step: 0.28, duty: 0.3, air: 0.36, rock: 0.18 },
    hop: { calm: { far: 1.5, high: 0.34, air: 0.3, rest: 0.3 }, flee: { far: 4.2, high: 0.94, air: 0.32, rest: 0.05 } }, body: { half: 0.48, r: 0.76 },
  },
  pony: { ...proportions.pony, step: 0.46, walk: 2.5, run: { speed: 11.5, step: 0.6, duty: 0.3, air: 0.4, rock: 0.15 }, body: { half: 0.88, r: 1.05 } },
  egret: { ...proportions.egret, step: 0.46, walk: 2.2, run: { speed: 10, step: 0.62, duty: 0.32, air: 0.3, rock: 0.12 }, body: { half: 0.7, r: 0.76 } },
  bear: { ...proportions.bear, step: 0.4, walk: 1.9, run: { speed: 6.8, step: 0.5, duty: 0.4, air: 0.16, rock: 0.14 }, body: { half: 1.1, r: 1.7 } },
};

export interface Beast {
  kind: Kind;
  alternate?: Kind;
  size: number;
  /** 同一種的第二隻換個毛色 */
  coat?: "dark";
  /** 從藏身的地方走到自己的位置；太吵就沿原路跑回去 */
  road: Pt[];
  /** 走到哪一點停下來探頭 */
  peek: number;
  /** 逃跑時慢幾秒起跑，讓同一條路上的前一隻先過 */
  late?: number;
  /** 到了之後沿著小圈散步：半徑、往左或往右彎 */
  loop: { r: number; side: 1 | -1 };
}

/** 草地上的每一隻。這裡的排列不是來的順序，順序由 arrivals 每一輪重抽 */
export const BEASTS: Beast[] = [
  { kind: "sheep", size: 1, road: [[7, -22.6], [0, -23], [-4.6, -20.6], [-5.6, -14.5], [-1.8, -9], [3.2, -5]], peek: 2, loop: { r: 1.4, side: -1 } },
  { kind: "duck", alternate: "otter", size: 1, road: [[-12.5, -11], [-12.5, -5.6], [-12.3, 0], [-12.9, 7.8]], peek: 1, loop: { r: 0.55, side: 1 } },
  { kind: "rabbit", alternate: "frog", size: 1, road: [[37, 1.8], [28, 1.4], [20.5, 1.2], [14, 1.8], [8, 5]], peek: 2, late: 0.18, loop: { r: 1.2, side: -1 } },
  { kind: "pig", size: 1, road: [[37, 1.8], [28, 1.4], [20.5, 1.8], [15.8, 3.2], [12.4, 6.6]], peek: 2, late: 0.8, loop: { r: 1, side: 1 } },
  { kind: "fox", size: 1, road: [[28, -10.6], [20, -10.8], [15, -10.6], [7.2, -9.4]], peek: 2, loop: { r: 0.9, side: 1 } },
  { kind: "duck", size: 0.72, road: [[-13.2, -11], [-13.2, -5.6], [-13.2, 0], [-12.2, 3.6]], peek: 1, loop: { r: 0.5, side: -1 } },
  { kind: "cow", size: 1, road: [[7, -23], [0, -23.4], [-4.8, -20.6], [-5.8, -14.5], [-3.2, -8], [-2.6, 0], [1.2, 5.4]], peek: 2, loop: { r: 1.7, side: -1 } },
  { kind: "sheep", alternate: "pony", size: 0.92, coat: "dark", road: [[-31, -13.6], [-23, -13.8], [-18.8, -10.4], [-12.5, -9], [-7.4, -7.6], [-6.2, -1], [-6.2, 4.6]], peek: 2, loop: { r: 1.2, side: -1 } },
  { kind: "rabbit", alternate: "squirrel", size: 0.8, coat: "dark", road: [[37, 1.8], [28, 1.4], [20.5, 1.2], [16, 1], [11.4, 0.6]], peek: 2, loop: { r: 0.9, side: -1 } },
  { kind: "deer", size: 1, road: [[7, -22.6], [0, -23], [-4.4, -20.4], [-4.8, -15], [-2.4, -11]], peek: 2, loop: { r: 1.1, side: -1 } },
  { kind: "pig", alternate: "egret", size: 0.68, road: [[-31, -13.6], [-23, -13.8], [-18.8, -10.4], [-12.5, -9], [-7.8, -7.4], [-6.6, -3.8]], peek: 2, loop: { r: 0.8, side: -1 } },
  { kind: "bear", size: 1, road: [[31, -11.4], [22, -11.8], [16.4, -10.6], [13.4, -5.6]], peek: 2, late: 0.7, loop: { r: 0.9, side: -1 } },
];

/** 設定頁先擺幾隻示範，挑還沒來的那幾種；不走第一隻要來的那條路，按開始後才不會迎面撞上 */
export const DEMO = [4, 5, 7, 8, 11] as const;

/** [先, 後]：後面那隻停在前面那隻的路上，先來的話會被穿過去 */
const BEFORE: readonly (readonly [first: number, then: number])[] = [[0, 9], [6, 9], [1, 5], [7, 10]];

/** 抽這一輪誰先來：熊固定最後，擋到路的那幾隻排在後面，其他隨機 */
export function arrivals(random: () => number): number[] {
  const bear = BEASTS.findIndex((b) => b.kind === "bear");
  const left = BEASTS.map((_, i) => i).filter((i) => i !== bear), order: number[] = [];
  while (left.length) {
    const ready = left.filter((i) => !BEFORE.some(([first, then]) => then === i && left.includes(first)));
    const next = ready[Math.floor(random() * ready.length)];
    order.push(next);
    left.splice(left.indexOf(next), 1);
  }
  return [...order, bear];
}

// ---------- 路線 ----------

export interface Track {
  length: number;
  at(s: number): { x: number; z: number; turn: number };
}

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (k: number) => k * k * (3 - 2 * k);
/** 臉的方向：0 是 +x，跟首頁的羊一樣 */
const facing = (dx: number, dz: number) => Math.atan2(-dz, dx);

/** 平滑穿過每一點的路，照走過的距離取位置 */
export function trackOf(points: readonly Pt[]): Track {
  const xs: number[] = [], zs: number[] = [], len: number[] = [0];
  const p = (i: number) => {
    if (i < 0) return [2 * points[0][0] - points[1][0], 2 * points[0][1] - points[1][1]] as Pt;
    const n = points.length;
    if (i >= n) return [2 * points[n - 1][0] - points[n - 2][0], 2 * points[n - 1][1] - points[n - 2][1]] as Pt;
    return points[i];
  };
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const steps = Math.max(4, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.25));
    for (let k = i ? 1 : 0; k <= steps; k++) {
      const u = k / steps;
      const at = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u ** 3);
      xs.push(at(0));
      zs.push(at(1));
    }
  }
  for (let i = 1; i < xs.length; i++) len.push(len[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]));
  const length = len[len.length - 1];
  const spot = (s: number) => {
    const want = clamp(s, 0, length);
    let lo = 0, hi = len.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (len[mid] <= want) lo = mid;
      else hi = mid;
    }
    const u = len[hi] > len[lo] ? (want - len[lo]) / (len[hi] - len[lo]) : 0;
    return [xs[lo] + (xs[hi] - xs[lo]) * u, zs[lo] + (zs[hi] - zs[lo]) * u] as const;
  };
  return {
    length,
    at(s) {
      const [x, z] = spot(s), a = spot(Math.max(0, s - 0.4)), b = spot(Math.min(length, s + 0.4));
      return { x, z, turn: facing(b[0] - a[0], b[1] - a[1]) };
    },
  };
}

/** 散步的小圈，接在路的終點，方向不會斷。side 是 1 往左彎、-1 往右彎 */
function circle({ x, z, turn }: { x: number; z: number; turn: number }, { r, side }: Beast["loop"]): Track {
  const cx = x - side * r * Math.sin(turn), cz = z - side * r * Math.cos(turn);
  return {
    length: Infinity,
    at(s) {
      const t = turn + (side * s) / r;
      return { x: cx + side * r * Math.sin(t), z: cz + side * r * Math.cos(t), turn: t };
    },
  };
}

/** 地面多高：只有橋是拱的 */
export function groundAt(x: number, z: number) {
  const dx = x - BRIDGE.x;
  if (Math.abs(z - BRIDGE.z) > BRIDGE.width / 2 + 0.6 || Math.abs(dx) > BRIDGE.span / 2) return 0;
  return (BRIDGE.rise * (1 + Math.cos((2 * Math.PI * dx) / BRIDGE.span))) / 2;
}

// ---------- 步態：腳步跟著走過的距離，不跟著時間，踩地的腳才不會滑 ----------

/** 腳踝離地 */
const ANKLE = 0.1;
/** 第幾隻腳在前面、在後面 */
const FORE = [1, 1, -1, -1] as const;
const REST = [0.06, -0.1, 0.12, -0.04];

export interface Pose {
  kind: Kind;
  visible: boolean;
  x: number;
  y: number;
  z: number;
  turn: number;
  /** 地面的斜度，走在橋上才有 */
  slope: number;
  /** 身體離地多高、前後怎麼俯仰（自己的單位，還沒乘大小） */
  lift: number;
  pitch: number;
  /** 四隻腳：前、前、後、後。踩地的腳在畫面上不會動 */
  legs: { angle: number; length: number; down: boolean }[];
  /** 走路時左右搖 */
  roll: number;
  /** 0 抬頭、1 低頭吃草 */
  graze: number;
  /** 警戒時頭抬得更高 */
  up: number;
  /** 頭往旁邊轉多少 */
  look: number;
  /** 剛踩下去的力道，用來揚起塵土；畫的人用過就歸零 */
  kick: number;
}

/** 腿伸直多長 */

/** 腳踝要在 (x, y)，算出腿的角度與長度 */
function reach(pose: Pose, body: Species, i: number, x: number, y: number, down: boolean) {
  const c = Math.cos(pose.pitch), s = Math.sin(pose.pitch), hx = FORE[i] * body.legX;
  const dx = x - (hx * c - body.hip * s), dy = y - (hx * s + body.hip * c + pose.lift), lx = dx * c + dy * s, ly = -dx * s + dy * c;
  const leg = pose.legs[i];
  leg.angle = Math.atan2(lx, -ly); leg.length = Math.hypot(lx, ly); leg.down = down;
}

function walkLegs(pose: Pose, body: Species, phase: number, stride: number) {
  const out = body.step * stride, front = out * (1 - 2 * ((phase * 2) % 1));
  pose.lift = Math.sqrt(legLength(body) ** 2 - front * front) - body.hip + ANKLE;
  pose.pitch = 0;
  pose.roll = Math.sin(phase * 2 * Math.PI) * 0.035 * stride;
  for (let i = 0; i < 4; i++) {
    const p = (phase + (i === 0 || i === 3 ? 0 : 0.5)) % 1, x = FORE[i] * body.legX;
    if (p < 0.5) reach(pose, body, i, x + out * (1 - 4 * p), ANKLE, true);
    else {
      const q = p * 2 - 1;
      reach(pose, body, i, x + out * (2 * ease(q) - 1), ANKLE + 0.24 * body.hip * Math.sin(Math.PI * q) * stride, false);
    }
  }
}

function runLegs(pose: Pose, body: Species, phase: number) {
  // 後腳蹬、騰空、前腳落地、再騰空
  const { step, duty, air, rock } = body.run, mid = duty / 2 + 0.02;
  pose.lift = ANKLE - 0.06 + (air * (1 - Math.cos(4 * Math.PI * (phase - mid)))) / 2;
  pose.pitch = rock * Math.cos(2 * Math.PI * (phase - mid - 0.25));
  pose.roll = 0;
  for (let i = 0; i < 4; i++) {
    const p = (((phase - (i < 2 ? 0.5 : 0) - (i % 2 ? 0.04 : 0)) % 1) + 1) % 1, x = FORE[i] * body.legX;
    if (p < duty) reach(pose, body, i, x + step * (1 - (2 * p) / duty), ANKLE, true);
    else {
      const q = (p - duty) / (1 - duty);
      reach(pose, body, i, x + step * (2 * ease(q) - 1), ANKLE + 0.5 * body.hip * Math.sin(Math.PI * q), false);
    }
  }
}

/** 跳：k 是在空中走了多少。後腿往後蹬直，落地前收到身體下面，前腳先伸出去 */
function hopLegs(pose: Pose, body: Species, k: number, high: number) {
  const up = Math.sin(Math.PI * k);
  pose.lift = ANKLE - 0.02 + (high * 4 * k * (1 - k)) / body.scale;
  pose.pitch = 0.42 * (1 - 2 * k) * Math.min(1, high);
  pose.roll = 0;
  for (let i = 0; i < 4; i++) {
    const leg = pose.legs[i];
    leg.angle = FORE[i] > 0 ? 0.2 + 0.7 * k * up : -1.1 * up * (1 - k) + 0.5 * k * up;
    leg.length = legLength(body);
    leg.down = false;
  }
}

function standLegs(pose: Pose, body: Species, settle: number) {
  // 站定時四隻腳前後錯開一點；剛停下來的腳慢慢收回來
  const full = legLength(body);
  pose.lift += (ANKLE - 0.02 - pose.lift) * settle;
  pose.pitch *= 1 - settle;
  pose.roll *= 1 - settle;
  for (let i = 0; i < 4; i++) {
    const leg = pose.legs[i];
    leg.angle += (REST[i] - leg.angle) * settle;
    leg.length += (full - leg.length) * settle;
    leg.down = true;
  }
}

// ---------- 每一隻 ----------

type Mode = "away" | "enter" | "stay" | "leave" | "flee";

const PEEK = 1.4;
/** 按開始後示範的那幾隻走回去：平常走路的幾倍快 */
const HURRY = 2;
/** 嚇到之後原地跳起來轉身 */
const LEAP = 0.34;
/** 同一時間要來好幾隻也排隊，不會疊在一起出現 */
const QUEUE = 1.6;
/** 鏡頭在哪個方向：警戒時轉頭看過去 */
const TO_CAMERA = -1.36;

interface Walker {
  beast: Beast;
  home: Track;
  loop: Track;
  peekAt: number;
  mode: Mode;
  track: Track;
  s: number;
  v: number;
  phase: number;
  /** 探頭還要多久；-1 是還沒走到 */
  peek: number;
  /** 起跑前的反應時間，大家不會同時跳 */
  delay: number;
  leap: number;
  from: number;
  /** 這一段散步要走到哪裡；下一次散步還要多久 */
  goal: number;
  rest: number;
  settle: number;
  /** 跳到一半：這一跳從哪裡、多遠、走了多少；ground 是落地後還要停多久 */
  jump: { from: number; far: number; k: number; high: number } | null;
  ground: number;
  clock: number;
  alert: number;
  pose: Pose;
}

const blank = (kind: Kind): Pose => ({
  kind,
  visible: false, x: 0, y: 0, z: 0, turn: 0, slope: 0, lift: 0, pitch: 0, roll: 0, graze: 0, up: 0, look: 0, kick: 0,
  legs: Array.from({ length: 4 }, () => ({ angle: 0, length: 1, down: true })),
});

export interface Scene {
  count: number;
  alert: boolean;
  scares: number;
  /** 設定頁：擺幾隻示範 */
  demo: boolean;
}

/** @param only 測試用：只放第幾隻；dice 抽順序用的亂數，測試傳固定的 */
export function createMeadow({ still = false, only, dice = Math.random, ready = () => true }: { still?: boolean; only?: number; dice?: () => number; ready?: (kind: Kind) => boolean } = {}) {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let scene: Scene = { count: 0, alert: false, scares: 0, demo: true };
  let queue = 0;
  let order = BEASTS.map((_, i) => i);
  let lineup = BEASTS.map((b) => b.kind);
  const loaded = BEASTS.map(() => false);

  const herd: Walker[] = BEASTS.map((beast, i) => {
    const home = trackOf(beast.road), loop = circle(home.at(home.length), beast.loop);
    // 探頭那一點離起點多遠
    const [px, pz] = beast.road[beast.peek];
    let peekAt = 0, best = Infinity;
    for (let s = 0; s < home.length; s += 0.2) {
      const p = home.at(s), d = Math.hypot(p.x - px, p.z - pz);
      if (d < best) [best, peekAt] = [d, s];
    }
    return { beast: { ...beast }, home, loop, peekAt, mode: "away", track: home, s: 0, v: 0, phase: 0, peek: -1, delay: 0, leap: 0, from: 0, goal: 0, rest: 0, settle: 1, jump: null, ground: 0, clock: i * 1.7, alert: 0, pose: blank(beast.kind) };
  });

  const poses = herd.map((w) => w.pose);
  const wanted = (i: number) => (only === undefined || i === only) && (scene.demo ? (DEMO as readonly number[]).includes(i) : order.indexOf(i) < scene.count);

  function place(w: Walker) {
    const { x, z, turn } = w.track.at(w.s), p = w.pose, duck = SPECIES[w.beast.kind].swims;
    p.x = x;
    p.z = z;
    p.turn = turn;
    p.y = duck ? STREAM.y : groundAt(x, z);
    p.slope = duck ? 0 : Math.atan2(groundAt(x + Math.cos(turn) * 0.6, z - Math.sin(turn) * 0.6) - groundAt(x - Math.cos(turn) * 0.6, z + Math.sin(turn) * 0.6), 1.2);
  }

  /** 直接站在自己的位置上：設定頁一開始、減少動態 */
  function settle(w: Walker) {
    w.mode = "stay";
    w.track = w.loop;
    w.s = w.goal = random() * w.beast.loop.r;
    w.v = 0;
    w.rest = 4 + random() * 10;
    w.settle = 1;
    w.peek = 0;
    standLegs(w.pose, SPECIES[w.beast.kind], 1);
    place(w);
    w.pose.visible = true;
  }

  function away(w: Walker) {
    w.mode = "away";
    w.v = 0;
    w.alert = 0;
    w.jump = null;
    Object.assign(w.pose, blank(w.beast.kind));
  }

  /** 沿原路回去：從現在的位置接回來時的路 */
  function turnBack(w: Walker, mode: "leave" | "flee") {
    const { x, z, turn } = w.pose, points: Pt[] = [[x, z]];
    const back = w.mode === "stay" ? w.home.length : w.s;
    // 正在走回去的路上又被嚇到：路不變，直接加速
    if (w.mode !== "leave") {
      for (let s = back - 4.5; s > 2; s -= 4.5) {
        const p = w.home.at(s);
        points.push([p.x, p.z]);
      }
      const end = w.home.at(0);
      if (points.length > 1 || Math.hypot(end.x - x, end.z - z) > 0.5) points.push([end.x, end.z]);
      else return away(w);
      w.track = trackOf(points);
      w.s = 0;
      w.v = 0;
      w.from = turn;
      w.leap = LEAP;
      w.jump = null;
      w.ground = 0;
    }
    w.mode = mode;
    w.delay = mode === "flee" ? random() * 0.15 + (w.beast.late ?? 0) : random() * 1.2;
  }

  // 先拿到形狀才讓這隻開始計步。示範的位置先排好，下載順序不影響站位。
  let pending = true;
  function refresh() {
    if (!pending) return false;
    pending = false;
    let changed = false;
    for (let j = 0; j < (scene.demo ? DEMO.length : Math.min(order.length, scene.count + 1)); j++) {
      const i = scene.demo ? DEMO[j] : order[j];
      if (loaded[i]) continue;
      if (!ready(lineup[i])) { pending = true; continue; }
      loaded[i] = true;
      changed = true;
    }
    if (still || scene.demo) herd.forEach((w, i) => {
      if (!wanted(i)) return;
      if (w.mode === "away") {
        w.beast.kind = w.pose.kind = lineup[i];
        settle(w);
      }
      w.pose.visible = loaded[i];
    });
    return changed;
  }

  function change(next: Scene) {
    const scared = next.scares > scene.scares;
    if (scared || next.demo !== scene.demo) {
      loaded.fill(false);
      if (!next.demo) order = arrivals(dice);
      lineup = BEASTS.map(({ kind, alternate }) => !next.demo && alternate && dice() >= 0.5 ? alternate : kind);
      queue = 0;
    }
    const reset = next.demo !== scene.demo;
    scene = { ...next };
    herd.forEach((w, i) => {
      if (w.mode === "away") return;
      if (reset && (still || next.demo || !w.pose.visible)) return away(w);
      if (still) {
        if (!wanted(i)) away(w);
      } else if (w.mode !== "flee" && scared) turnBack(w, "flee");
      else if (!wanted(i) && (w.mode === "enter" || w.mode === "stay")) turnBack(w, "leave");
    });
    pending = true;
    refresh();
  }

  function move(w: Walker, target: number, dt: number, rate: number) {
    w.v += clamp(target - w.v, -rate * 1.8 * dt, rate * dt);
    if (w.v < 0.02 && target === 0) w.v = 0;
    w.s += w.v * dt;
    return w.v * dt;
  }

  /** 用跳的往前 far 這麼遠；跳到一半一定跳完，落地才停。回傳這一格往前多少 */
  function bound(w: Walker, body: Species, far: number, dt: number) {
    const fleeing = w.mode === "flee", hurry = w.mode === "leave" ? 1.7 : 1, hop = body.hop![fleeing ? "flee" : "calm"];
    const { high, air } = hop;
    const length = hop.far * hurry, rest = hop.rest / hurry ** 3, was = w.s;
    if (!w.jump) {
      w.ground -= dt;
      if (w.ground > 0 || far < 0.05) {
        w.v = 0;
        return 0;
      }
      const reachable = fleeing ? length : Math.min(length * w.beast.size, far);
      w.jump = { from: w.s, far: reachable, k: 0, high: high * Math.sqrt(reachable / length) };
    }
    const j = w.jump;
    j.k = Math.min(1, j.k + dt / air);
    w.s = j.from + j.far * j.k;
    w.v = j.far / air;
    hopLegs(w.pose, body, j.k, j.high);
    w.settle = 0;
    if (j.k === 1) {
      w.jump = null;
      w.ground = rest * (0.8 + random() * 0.4);
      if (fleeing) w.pose.kick = w.beast.size;
    }
    return w.s - was;
  }

  function step(w: Walker, i: number, dt: number) {
    const p = w.pose;
    w.clock += dt;
    if (w.mode === "away") {
      if (!loaded[i] || queue > 0 || !wanted(i)) return;
      w.beast.kind = p.kind = lineup[i];
      // 示範的那隻還在往同一個出口走，等牠走完，不然會迎面撞上
      const [x, z] = w.beast.road[0];
      for (const o of herd) {
        if (o.mode !== "leave" && o.mode !== "flee" && !(o.mode === "enter" && o.s < 12)) continue;
        if (Math.hypot(o.beast.road[0][0] - x, o.beast.road[0][1] - z) < 6) return;
      }
      queue = QUEUE;
      w.mode = "enter";
      w.track = w.home;
      w.s = w.v = w.phase = 0;
      w.peek = -1;
      p.visible = true;
    }
    const { kind, size } = w.beast, body = SPECIES[kind], duck = body.swims, scale = body.scale * size;
    const alert = scene.alert && w.mode !== "flee";
    w.alert += ((alert ? 1 : 0) - w.alert) * (1 - Math.exp(-dt * (alert ? 14 : 3)));

    let gone = 0, running = false;
    const pace = body.walk * (0.7 + 0.3 * size);
    if (w.mode === "enter") {
      const left = w.track.length - w.s;
      if (w.peek < 0 && w.s >= w.peekAt - 0.6) w.peek = PEEK;
      const hold = w.peek > 0 || alert;
      if (w.peek > 0 && w.v < 0.1 && !alert) w.peek -= dt;
      if (w.peek > -1 && w.peek <= 0) w.peek = 0;
      gone = body.hop ? bound(w, body, hold ? 0 : left, dt) : move(w, hold ? 0 : Math.min(pace, 0.25 + left * 1.1), dt, 5);
      if (w.s >= w.track.length - 0.05 && !w.jump) {
        w.mode = "stay";
        w.track = w.loop;
        w.s = w.goal = 0;
        w.v = 0;
        w.rest = 7 + random() * 9;
      }
    } else if (w.mode === "stay") {
      if (!alert) w.rest -= dt;
      if (w.rest <= 0) {
        // 換一小塊草吃
        w.goal = w.s + w.beast.loop.r * (0.7 + random() * 0.6);
        w.rest = 11 + random() * 13;
      }
      const left = w.goal - w.s, stop = alert || left < 0.04;
      gone = body.hop ? bound(w, body, stop ? 0 : left, dt) : move(w, stop ? 0 : Math.min(pace * 0.62, 0.2 + left * 1.4), dt, 4);
    } else {
      w.delay -= dt;
      if (w.delay <= 0 && w.leap > 0) w.leap = Math.max(0, w.leap - dt);
      if (w.delay <= 0 && w.leap === 0) {
        const fleeing = w.mode === "flee", left = w.track.length - w.s;
        if (body.hop) gone = bound(w, body, left, dt);
        else {
          running = fleeing && !duck;
          gone = move(w, fleeing ? body.run.speed : body.walk * HURRY, dt, fleeing ? body.run.speed * 2.2 : 8);
          // 起跑第一步就有速度，不會在原地滑
          if (running) w.v = Math.max(w.v, body.run.speed * 0.45);
        }
      }
      if (w.s >= w.track.length - 0.05) return away(w);
    }

    const before = p.turn, { turn } = (place(w), p);
    const leaping = (w.mode === "leave" || w.mode === "flee") && w.leap > 0;
    if (leaping) {
      // 跳起來在空中轉身；越大隻跳得越低
      const k = w.delay > 0 ? 0 : 1 - w.leap / LEAP, high = (w.mode === "flee" ? 1 : 0.45) / Math.max(1, scale * 0.85), up = Math.sin(Math.PI * k);
      p.turn = w.from + wrap(turn - w.from) * ease(k);
      if (duck) p.lift = up * 0.7 * high;
      else if (k > 0) {
        p.lift = ANKLE - 0.02 + up * 1.25 * high;
        p.pitch = 0.22 * up * high;
        for (let n = 0; n < 4; n++) {
          const leg = p.legs[n];
          leg.angle = FORE[n] * 0.55 * up * high;
          leg.length = legLength(body) * (1 - 0.12 * up);
          leg.down = false;
        }
        w.settle = 1;
        w.phase = 0;
      }
    } else if (duck) {
      // 逃的時候拍著水一跳一跳往上游衝
      const fast = clamp(w.v / body.run.speed);
      w.phase += gone * 0.34;
      p.lift = Math.sin(w.clock * 1.8) * 0.05 + fast * Math.abs(Math.sin(w.phase * Math.PI)) * body.run.air;
      p.pitch = fast * body.run.rock;
    } else if (running) {
      const was = Math.floor(w.phase * 2);
      w.phase += (gone * body.run.duty) / (2 * body.run.step * scale);
      if (Math.floor(w.phase * 2) !== was) p.kick = Math.min(1.5, size * body.body.r * 0.8);
      runLegs(p, body, w.phase % 1);
      w.settle = 0;
    } else if (w.v > 0 && !body.hop) {
      // 轉彎時步子變小：身體轉得越急，踩著的腳才不會被拖著走
      const bend = Math.abs(wrap(turn - before)) / Math.max(gone, 1e-4), tight = 0.22 / Math.max(1e-4, 2 * body.step * scale * scale * body.legX * bend);
      const stride = clamp(Math.min(w.v / body.walk, tight), 0.18, 1);
      w.phase = (w.phase + gone / (4 * body.step * stride * scale)) % 1;
      walkLegs(p, body, w.phase, stride);
      w.settle = 0;
    } else if (!w.jump && w.settle < 1) {
      w.settle = Math.min(1, w.settle + dt * (body.hop ? 7 : 3));
      standLegs(p, body, w.settle);
    }

    // 低頭吃草一陣子、抬頭嚼幾下；走路、探頭、警戒時頭是抬著的
    const calm = w.mode === "stay" && w.v < 0.1 ? 1 - w.alert : 0;
    const cycle = Math.sin(w.clock * 0.45 + i), eat = clamp((cycle + 0.35) / 0.5);
    p.graze += (ease(eat) * calm - p.graze) * (1 - Math.exp(-dt * (alert ? 16 : 3.2)));
    p.up += ((leaping || running ? 0.7 : w.alert) - p.up) * (1 - Math.exp(-dt * 14));
    const glance = w.mode === "enter" && w.peek > 0 ? Math.sin(w.clock * 2.6) * 0.55 : Math.sin(w.clock * 0.7 + i * 2) * 0.45 * (1 - p.graze) * calm;
    const stare = clamp(wrap(TO_CAMERA - p.turn), -0.95, 0.95) * w.alert;
    p.look += (glance + stare - p.look) * (1 - Math.exp(-dt * (alert ? 16 : 5)));
  }

  change(scene);

  return {
    poses: () => poses,
    modes: () => herd.map((w) => w.mode),
    change, refresh,
    /** 往前走一格；dt 是秒。大的 dt 切成小步，慢的機器上也不會跳過轉身 */
    step(dt: number) {
      if (still) return;
      for (let left = Math.min(dt, 0.25); left > 1e-6; left -= 1 / 60) {
        const d = Math.min(left, 1 / 60);
        queue = Math.max(0, queue - d);
        herd.forEach((w, i) => step(w, i, d));
      }
    },
  };
}

export type Meadow = ReturnType<typeof createMeadow>;
