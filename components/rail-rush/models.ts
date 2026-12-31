// 鋪軌大作戰的造型：樹、石頭、鐵軌、車站、火車各由哪些零件組成、擺在哪。只有數字，不依賴 three.js：
// engine.ts（three.js）與 components/rail-rush-lite（自己的引擎）都照這份做，亂數順序才會一樣、兩版長得一樣。
import { COLS, ROWS, type Cell } from "@/lib/rail-rush/game";
import type { Theme } from "./themes";
import { Vec, v3 } from "./vec";

type Triple = [number, number, number];
export type Shape =
  | { k: "box"; size: Triple }
  /** three.js 的 CylinderGeometry；top 0 就是圓錐 */
  | { k: "cylinder"; top: number; bottom: number; h: number; seg: number }
  | { k: "ico"; r: number }
  /** 多邊形往上長、上下各一圈倒角（SLAB_BEVEL）；points 是 three.js Shape 的平面座標（y 是 -z） */
  | { k: "slab"; points: [number, number][]; height: number }
  /** 十二面體，每個角照 bump 微微凸出或凹入，再縮放 */
  | { k: "bumpy"; salt: number; size: Triple }
  /** 直接給三角形的頂點，每片面自己一個方向 */
  | { k: "tris"; v: number[] };
export interface Part { shape: Shape; color: string; p: Triple; r: Triple; s: Triple }

export const SLAB_BEVEL = { thickness: 0.07, size: 0.05 };
/** 同一個角在各面用同一個值（先取兩位小數）才不會裂開 */
export function bump(x: number, y: number, z: number, salt: number) {
  const [a, b, c] = [x, y, z].map((n) => Math.round(n * 100));
  return 0.9 + (Math.abs(Math.sin(a * 12.9 + b * 78.2 + c * 37.7 + salt) * 43758.5) % 1) * 0.2;
}

/** 格子的中心在場景裡的位置 */
export const at = ({ x, y }: Cell) => new Vec(x - (COLS - 1) / 2, 0, y - (ROWS - 1) / 2);

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const part = (parts: Part[], shape: Shape, color: string, x: number, y: number, z: number) => {
  const o: Part = { shape, color, p: [x, y, z], r: [0, 0, 0], s: [1, 1, 1] };
  parts.push(o);
  return o;
};
export const box = (parts: Part[], w: number, h: number, d: number, color: string, x: number, y: number, z: number) =>
  part(parts, { k: "box", size: [w, h, d] }, color, x, y, z);
export const cylinder = (parts: Part[], top: number, bottom: number, h: number, color: string, x: number, y: number, z: number, seg = 12) =>
  part(parts, { k: "cylinder", top, bottom, h, seg }, color, x, y, z);
export const tris = (parts: Part[], v: number[], color: string) => part(parts, { k: "tris", v }, color, 0, 0, 0);
/** 自己一串亂數，不動到樹石那一串 */
export const dice = (start: number) => {
  let s = start * 16807 % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
const turned = (o: Part) => {
  o.r[1] = rnd() * 6;
  return o;
};

// ---------- 樹與石頭 ----------
const pine = (g: Part[], k: number, x = 0, z = 0) => {
  turned(cylinder(g, 0.09 * k, 0.11 * k, 0.4 * k, "#9b6f4c", x, 0.2 * k, z, 6));
  turned(cylinder(g, 0, 0.46 * k, 0.65 * k, "#3f9a6c", x, 0.65 * k, z, 6));
  turned(cylinder(g, 0, 0.33 * k, 0.55 * k, "#4fb07c", x, 1.02 * k, z, 6));
};
export const ico = (g: Part[], r: number, color: string, x: number, y: number, z: number) => part(g, { k: "ico", r }, color, x, y, z);
const tree = (g: Part[], cell: Cell) => {
  const position = at(cell).add(v3(rnd() * 0.2 - 0.1, 0, rnd() * 0.2 - 0.1));
  const t = rnd(), k = 0.7 + rnd() * 0.35;
  if (t < 0.34) pine(g, k);
  else if (t < 0.62) {
    cylinder(g, 0.1 * k, 0.13 * k, 0.5 * k, "#9b6f4c", 0, 0.25 * k, 0, 6);
    turned(ico(g, 0.42 * k, "#62b56c", 0, 0.78 * k, 0));
    turned(ico(g, 0.26 * k, "#7cc67a", 0.16 * k, 1.05 * k, 0.05));
  } else if (t < 0.8) {
    cylinder(g, 0.08 * k, 0.1 * k, 0.36 * k, "#9b6f4c", 0, 0.18 * k, 0, 6);
    turned(ico(g, 0.32 * k, "#4aa874", 0, 0.86 * k, 0)).s[1] = 1.8;
  } else {
    pine(g, 0.72, -0.18, -0.12);
    pine(g, 0.54, 0.22, 0.16);
  }
  return position;
};
const polygon = (cx: number, cz: number, n: number, radius: number) => {
  const turn = rnd() * 6.28;
  return Array.from({ length: n }, (_, i): [number, number] => {
    const a = turn + ((i + rnd() * 0.6) / n) * 6.28, r = radius * (0.82 + rnd() * 0.3);
    return [cx + Math.cos(a) * r, -(cz + Math.sin(a) * r)];
  });
};
const slab = (g: Part[], points: [number, number][], y: number, height: number, color: string) => part(g, { k: "slab", points, height }, color, 0, y, 0);
/** 稜角大岩與疊層岩兩種，大小、凹凸、角度各自不同。回傳是不是疊層岩 */
const rock = (g: Part[], besideLayered: boolean) => {
  const size = 0.82 + rnd() * 0.36;
  const tall = rnd() < 0.4;
  const layered = rnd() < (besideLayered ? 0.2 : 0.5); // 隔壁已經是疊層岩就少出一顆，才不會整塊都一樣
  if (layered) {
    // 上層不置中，往隨機一邊偏
    const lean = rnd() * 6.28, off = 0.05 + rnd() * 0.09;
    const x = Math.cos(lean) * off, z = Math.sin(lean) * off;
    const h = 0.16 + rnd() * 0.16, h2 = 0.12 + rnd() * 0.12;
    slab(g, polygon(0, 0, 7, 0.48 * size), 0.07, h, "#b9b1d4");
    slab(g, polygon(x, z, 6, (0.29 + rnd() * 0.07) * size), 0.15 + h, h2, "#d3cde9");
    if (tall) slab(g, polygon(x * 1.6, z * 1.6, 5, 0.18 * size), 0.22 + h + h2, 0.14, "#b9b1d4");
    return true;
  }
  const r = (tall ? 0.58 : 0.52) * size, high = (tall ? 0.66 + rnd() * 0.2 : 0.36 + rnd() * 0.14) * size;
  turned(part(g, { k: "bumpy", salt: rnd() * 99, size: [r, high, r * 0.92] }, "#b9b1d4", 0, high * 0.55, 0));
  return false;
};
/** 一格樹或石頭。pull 是石頭往隔壁石頭靠過去的位移，靠近了就自然嵌在一起 */
export function plantModel(o: { id: number; kind: "tree" | "rock"; cell: Cell }, pull: Vec, besideLayered: boolean, theme: Theme) {
  seed = 1000 + o.id * 97 + o.cell.x * 31 + o.cell.y;
  rnd(); // 種子小的時候第一個亂數永遠偏小，丟掉
  const parts: Part[] = [];
  const position = o.kind === "tree" ? tree(parts, o.cell) : at(o.cell).add(pull);
  const layered = o.kind === "rock" && rock(parts, besideLayered);
  for (const p of parts) p.color = theme.dye[p.color] ?? p.color;
  return { position, parts, layered };
}

// ---------- 工具：柄的尾端在原點、往上長，刃朝 -x（往那邊敲） ----------
const TOOL_LENGTH = 1.05;
export function toolModel(kind: "tree" | "rock", color: string) {
  const g: Part[] = [], top = TOOL_LENGTH - 0.12;
  cylinder(g, 0.045, 0.06, TOOL_LENGTH, "#a8744c", 0, TOOL_LENGTH / 2, 0, 8);
  if (kind === "tree") {
    box(g, 0.24, 0.2, 0.13, color, -0.04, top, 0);
    box(g, 0.2, 0.3, 0.09, color, -0.2, top, 0);
    box(g, 0.08, 0.44, 0.05, "#ffffff", -0.33, top, 0); // 磨亮的刃
  } else {
    box(g, 0.2, 0.17, 0.15, color, 0, top, 0);
    // 兩邊各一根尖角，微微往下彎
    for (const side of [-1, 1]) cylinder(g, 0, 0.085, 0.52, color, side * 0.33, top - 0.05, 0, 6).r[2] = -side * (Math.PI / 2 + 0.2);
  }
  return g;
}

// ---------- 鐵軌：每格畫「從哪一邊進、往哪一邊出」 ----------
const direction = (a: Cell, b: Cell) => new Vec(b.x - a.x, 0, b.y - a.y);
/** 這格軌道上 u（0 入口–1 出口）的位置與方向 */
export function along(path: Cell[], i: number, u: number) {
  const into = i > 0 ? direction(path[i - 1], path[i]) : direction(path[0], path[1]);
  const out = i < path.length - 1 ? direction(path[i], path[i + 1]) : into.clone();
  const center = at(path[i]);
  const a = center.clone().addScaledVector(into, -0.5), b = center.clone().addScaledVector(out, 0.5);
  const position = a.clone().multiplyScalar((1 - u) ** 2).addScaledVector(center, 2 * u * (1 - u)).addScaledVector(b, u * u);
  const heading = center.clone().sub(a).multiplyScalar(1 - u).add(b.sub(center).multiplyScalar(u)).normalize();
  return { position, heading };
}
export function railModel(path: Cell[], i: number) {
  const parts: Part[] = [];
  const piece = (u: number, w: number, h: number, d: number, color: string, side: number, y: number) => {
    const { position, heading } = along(path, i, u);
    box(parts, w, h, d, color, position.x - heading.z * side, y, position.z + heading.x * side).r[1] = -Math.atan2(heading.z, heading.x);
  };
  for (const u of [0.17, 0.5, 0.83]) piece(u, 0.13, 0.06, 0.72, "#a8744c", 0, 0.04);
  for (const side of [-0.22, 0.22]) for (let k = 0; k < 6; k++) piece((k + 0.5) / 6, 0.2, 0.07, 0.08, "#3b4560", side, 0.1);
  return parts;
}

// ---------- 車站 ----------
export function stationModel(cells: Cell[], roof: string, flag: string) {
  const g: Part[] = [];
  box(g, 2, 0.18, 0.95, "#cdc6dd", 0, 0.09, 0);
  box(g, 1.4, 0.7, 0.68, "#f5dcb0", 0, 0.5, 0);
  for (const [z, tilt] of [[-0.21, -0.5], [0.21, 0.5]]) box(g, 1.62, 0.1, 0.54, roof, 0, 1.0, z).r[0] = tilt;
  box(g, 0.26, 0.4, 0.04, "#4a3028", -0.3, 0.38, 0.35);
  box(g, 0.28, 0.22, 0.04, "#7fc4e8", 0.3, 0.57, 0.35);
  box(g, 0.06, 1.3, 0.06, "#3b4560", 0.9, 0.83, 0.3);
  box(g, 0.42, 0.26, 0.04, flag, 1.14, 1.33, 0.3);
  return { position: at(cells[0]).add(v3(0.5, 0, 0)), parts: g };
}

/** 蓋在水面上的橋：木板橋面與四根橋樁，鐵軌鋪在上面 */
export function bridgeModel(cell: Cell) {
  const g: Part[] = [], { x, z } = at(cell);
  for (let i = 0; i < 5; i++) box(g, 0.19, 0.05, 1, i % 2 ? "#c9986a" : "#bb8757", x - 0.4 + i * 0.2, 0.035, z);
  for (const dx of [-0.44, 0.44]) for (const dz of [-0.44, 0.44]) box(g, 0.12, 0.34, 0.12, "#8a5a3a", x + dx, 0.17, z + dz);
  return g;
}

// ---------- 補給車與中途站 ----------
/** 補給車的車身，原點是那一格的中心 */
export function cartModel() {
  const g: Part[] = [], wood = "#8a5a3a";
  box(g, 1, 0.1, 0.74, "#c08a5a", 0, 0.26, 0);
  for (const z of [-0.36, 0.36]) box(g, 1.04, 0.1, 0.05, wood, 0, 0.36, z);
  for (const x of [-0.5, 0, 0.5]) box(g, 0.05, 0.1, 0.74, wood, x, 0.36, 0);
  for (const x of [-0.32, 0.32]) for (const z of [-0.4, 0.4]) {
    cylinder(g, 0.17, 0.17, 0.08, "#3b4560", x, 0.17, z).r[0] = Math.PI / 2;
    cylinder(g, 0.07, 0.07, 0.1, "#f2c14e", x, 0.17, z).r[0] = Math.PI / 2;
  }
  return g;
}
/** 車上的貨：左邊木頭、右邊石頭；拿走就收掉 */
export function cargoModel() {
  const g: Part[] = [];
  for (const [x, y] of [[-0.38, 0.42], [-0.14, 0.42], [-0.26, 0.61]]) {
    cylinder(g, 0.115, 0.115, 0.66, "#b57c4e", x, y, 0).r[0] = Math.PI / 2;
    for (const end of [-0.335, 0.335]) cylinder(g, 0.09, 0.09, 0.02, "#f0cf9c", x, y, end).r[0] = Math.PI / 2;
  }
  for (const [x, y, z, r, color] of [
    [0.17, 0.43, -0.18, 0.15, "#b9b1d4"], [0.36, 0.43, -0.12, 0.14, "#d3cde9"], [0.18, 0.43, 0.15, 0.15, "#d3cde9"], [0.37, 0.43, 0.17, 0.14, "#b9b1d4"], [0.27, 0.62, 0.02, 0.15, "#c9bfe4"],
  ] as const) ico(g, r, color, x, y, z).r[1] = x * 9 + z * 5;
  return g;
}
/** 補給車旁邊的黃格：跟「＋」一樣的圓角粗框，平貼在地上，車子才蓋得住它；圖示由頁面上的 SupplyMarks 畫 */
export function markModel(cell: Cell) {
  const g: Part[] = [], { x, z } = at(cell);
  const plate = (half: number, round: number, y: number, color: string) => {
    const edge = Array.from({ length: 24 }, (_, i): [number, number] => {
      const corner = Math.floor(i / 6), a = ((corner + (i % 6) / 5) * Math.PI) / 2;
      const [sx, sz] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][corner];
      return [x + sx * (half - round) + Math.cos(a) * round, z + sz * (half - round) + Math.sin(a) * round];
    });
    tris(g, edge.flatMap((a, i) => { const b = edge[(i + 1) % 24]; return [x, y, z, b[0], y, b[1], a[0], y, a[1]]; }), color);
  };
  plate(0.5, 0.12, 0.014, "#020d15");
  plate(0.44, 0.08, 0.02, "#ffdf80");
  return g;
}
/** 中途站前的淡黃鐵軌：照著鋪過去 */
export function guideModel([a, b]: Cell[]) {
  const pale: Record<string, string> = { "#3b4560": "#c79a3a", "#a8744c": "#e6c67c" };
  const path = [{ x: a.x - 1, y: a.y }, a, b, { x: b.x + 1, y: b.y }];
  return [1, 2].flatMap((i) => railModel(path, i)).map((p) => ({ ...p, color: pale[p.color] }));
}
export function guideFloor(cells: Cell[]) {
  const g: Part[] = [];
  for (const cell of cells) { const { x, z } = at(cell); box(g, 0.86, 0.02, 0.86, "#fff0b8", x, 0.012, z); }
  return g;
}
/** 浮在車站上面的箭頭，尖端朝下、正面朝 +z；原點在尖端上方 0.4 */
export function arrowModel(color: string) {
  const g: Part[] = [];
  box(g, 0.32, 0.4, 0.1, color, 0, 0.38, 0);
  const head = cylinder(g, 0.4, 0.4, 0.1, color, 0, 0, 0, 3);
  head.r[0] = Math.PI / 2;
  head.s[0] = 1.2;
  return g;
}
/** 終點前的柵欄：柱子與橫桿；橫桿原點在轉軸，放下時朝 -z 伸出去 */
export const gatePost = () => cylinder([], 0.07, 0.09, 0.8, "#3b4560", 0, 0.4, 0, 8);
export function gateArm() {
  const g: Part[] = [];
  for (let i = 0; i < 6; i++) box(g, 0.09, 0.11, 0.2, i % 2 ? "#ffffff" : "#e2583a", 0, 0, -0.1 - i * 0.2);
  return g;
}

// ---------- 火車：車頭、木材車、礦車 ----------
export function trainModel(): Part[][] {
  seed = 7;
  const car = (build: (g: Part[]) => void) => {
    const g: Part[] = [];
    for (const x of [-0.25, 0.25]) for (const z of [-0.3, 0.3]) cylinder(g, 0.13, 0.13, 0.09, "#22203a", x, 0.27, z).r[0] = Math.PI / 2;
    build(g);
    return g;
  };
  return [
    car((g) => {
      box(g, 0.9, 0.16, 0.56, "#3b4560", 0, 0.4, 0);
      box(g, 0.4, 0.58, 0.58, "#e2583a", -0.23, 0.76, 0);
      box(g, 0.5, 0.1, 0.66, "#f2c14e", -0.23, 1.1, 0);
      cylinder(g, 0.22, 0.22, 0.5, "#e2583a", 0.19, 0.68, 0).r[2] = Math.PI / 2;
      cylinder(g, 0.24, 0.24, 0.07, "#3b4560", 0.42, 0.68, 0).r[2] = Math.PI / 2;
      cylinder(g, 0.1, 0.1, 0.06, "#ffe9a8", 0.47, 0.7, 0).r[2] = Math.PI / 2;
      cylinder(g, 0.11, 0.08, 0.28, "#3b4560", 0.29, 1.02, 0);
      box(g, 0.1, 0.13, 0.45, "#f2c14e", 0.47, 0.42, 0);
    }),
    car((g) => {
      box(g, 0.82, 0.14, 0.56, "#3b4560", 0, 0.4, 0);
      box(g, 0.76, 0.28, 0.54, "#4a86c9", 0, 0.61, 0);
      for (const [z, y] of [[-0.14, 0.82], [0.11, 0.82], [-0.02, 0.99]]) cylinder(g, 0.1, 0.1, 0.64, "#a8744c", 0, y, z, 8).r[2] = Math.PI / 2;
    }),
    car((g) => {
      box(g, 0.82, 0.14, 0.56, "#3b4560", 0, 0.4, 0);
      box(g, 0.76, 0.28, 0.54, "#f2c14e", 0, 0.61, 0);
      for (let i = 0; i < 5; i++) turned(box(g, 0.22, 0.19, 0.22, "#c9bfe4", -0.2 + rnd() * 0.4, 0.83, -0.12 + rnd() * 0.24));
    }),
  ];
}
/** 煙：半徑、顏色 */
export const PUFF = { r: 0.2, color: "#ffffff" };

/** 光、天空、地面的顏色 */
export const LOOK = {
  sky: ["#d3ecea", "#d3ecea", "#a9d8e8", "#7fc0e0"],
  hemi: { sky: "#ffffff", ground: "#9a96c8", intensity: 1.9 },
  sun: { color: "#fff4df", intensity: 1.5, shadow: 2048, normalBias: 0.03 },
  fill: "#ffe9c9",
  ground: { light: "#80cba7", dark: "#76c29e" },
};
