// 領地戰的島怎麼擺：three.js 版（engine.js）與自己的引擎（components/territory-lite/worker.ts）讀同一份，兩邊才長得一樣。
// 只有數字，不碰 three.js，也不碰題庫。

/** 一格多寬、格子之間的縫、棋盤外留多少草地 */
export const CELL = 2.4, GAP = 0.22, MARGIN = 4.2;
/** 島底在四周各多留一格草地，給外圍的樹石 */
export const ISLAND_MARGIN = MARGIN + CELL;
/** 土地一塊接一塊翻面的間隔、翻一塊多久；TILE_Y 是土地中心的高度，繞著中心翻 */
export const STAGGER_MS = 150, FLIP_MS = 640, TILE_H = 0.34, TILE_Y = 0.12 + TILE_H / 2;
/** 遊戲中最下面一列可以被題目框蓋住多少（一格的幾成），棋盤才放得大 */
export const CROP = 0.35;
export const FOV = 24, TOUR_DEG = 5;
/** 遊戲中從正上方看，棋盤不傾斜。差 0.1 度是為了讓鏡頭還分得出哪邊是上 */
export const STRAIGHT = 89.9 * (Math.PI / 180);
export const TEAM = {
  left: { main: "#3f78c9", light: "#5d93dd", dark: "#2d5a9e" },
  right: { main: "#e2583a", light: "#f07a52", dark: "#b8432b" },
};

/** 第 i 格的中心（x、z） */
export const cellAt = (i: number, cols: number, rows: number): [number, number] => [
  ((i % cols) - (cols - 1) / 2) * CELL,
  (Math.floor(i / cols) - (rows - 1) / 2) * CELL,
];

/** 兩隊的城塔站在出發那格的外側；從正上方看時上下都被切掉，所以放在左右。藍隊在 (-x, -z)，紅隊在 (x, z) */
export const towerAt = (cols: number, rows: number) => ({ x: (cols * CELL) / 2 + MARGIN * 0.55, z: (rows * CELL) / 2 - CELL / 2 });

/** 投影子的光：位置固定，範圍照島的大小 */
export function sunFor(cols: number, rows: number) {
  const half = (Math.max(cols, rows) * CELL) / 2 + ISLAND_MARGIN + 3;
  return { position: [-18, 40, 26] as [number, number, number], camera: { left: -half, right: half, top: half, bottom: -half, near: 1, far: 160 } };
}

export interface Plant {
  kind: "round" | "pine" | "rock";
  x: number;
  z: number;
  /** 大小 */
  s: number;
  /** 石頭朝哪邊 */
  yaw: number;
}

const lcg = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** 樹與石頭：沿棋盤四邊交錯放在草地內側、中段與外緣，角落也有。同樣的行列數每次都一樣 */
export function plantsFor(cols: number, rows: number): Plant[] {
  const W = cols * CELL, D = rows * CELL, tower = towerAt(cols, rows);
  const rnd = lcg(cols * 31 + rows * 7), turn = lcg(cols * 17 + rows * 5 + 11);
  const spacing = 2.6, corner = MARGIN / 2;
  const depths = [MARGIN * 0.55, MARGIN * 0.87, ISLAND_MARGIN - 1.55];
  const depth = (index: number) => depths[index % depths.length];
  const ring: [number, number][] = [];
  for (let x = -W / 2 - corner, i = 0; x <= W / 2 + corner; x += spacing, i++) ring.push([x, -D / 2 - depth(i)], [x, D / 2 + depth(i + 1)]);
  for (let z = -D / 2 + 1, i = 0; z <= D / 2 - 1; z += spacing, i++) ring.push([-W / 2 - depth(i + 2), z], [W / 2 + depth(i), z]);
  const out: Plant[] = [];
  for (const [x, z] of ring) {
    if (Math.hypot(x + tower.x, z + tower.z) < 2.6 || Math.hypot(x - tower.x, z - tower.z) < 2.6) continue;
    const pick = rnd(), px = x + (rnd() - 0.5) * 0.8, pz = z + (rnd() - 0.5) * 0.8;
    if (pick < 0.42) out.push({ kind: "round", x: px, z: pz, s: 0.55 + rnd() * 0.25, yaw: 0 });
    else if (pick < 0.7) out.push({ kind: "pine", x: px, z: pz, s: 0.55 + rnd() * 0.2, yaw: 0 });
    else if (pick < 0.85) out.push({ kind: "rock", x: px, z: pz, s: 0.35 + rnd() * 0.25, yaw: turn() * 6 });
  }
  return out;
}
