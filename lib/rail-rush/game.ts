/** 鋪軌大作戰的規則；3D 與按鈕只呈現這裡的結果。 */

/** 兩個車站之間的主要範圍，一定在畫面裡 */
export const COLS = 18;
export const ROWS = 9;
/** 主要範圍外再留幾格鋪滿螢幕：看得到的格子都能清、能鋪 */
export const MARGIN_X = 5;
export const MARGIN_Y = 6;
export const START_ROW = 4;
export const START_WOOD = 3;
export const ROCKS = 40;
export const TREES = 150;
/** 倒數完火車再停多久、之後幾毫秒走一格（初始值，試玩後調） */
export const HOLD_MS = 8000;
export const STEP_MS = 3000;

export type Level = "easy" | "hard";
export type Cell = { x: number; y: number };
/** 一格一個；相鄰的石頭畫面上接成一塊，但要一格一格拆。長什麼樣子由 3D 決定 */
export type Obstacle = { id: number; kind: "tree" | "rock"; cell: Cell };
export type TapEvent = "clear" | "rail" | "noWood" | null;

export interface Game {
  level: Level;
  obstacles: Obstacle[];
  /** 鐵軌，從出發站排到盡頭 */
  path: Cell[];
  /** 車頭在 path 的第幾格 */
  head: number;
  wood: number;
  /** 終點站軌道的第一格；鐵軌放到它旁邊就自動接上 */
  goal: Cell;
  connected: boolean;
  status: "playing" | "won" | "lost";
}

export const key = (c: Cell) => `${c.x},${c.y}`;
const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;
const adjacent = (a: Cell, b: Cell) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
const inside = (c: Cell) => c.x >= -MARGIN_X && c.x < COLS + MARGIN_X && c.y >= -MARGIN_Y && c.y < ROWS + MARGIN_Y;

/** 出發站與終點站的房子（鐵軌後方那一排） */
export const startStation: Cell[] = [{ x: 1, y: START_ROW - 1 }, { x: 2, y: START_ROW - 1 }];
export const goalStation = (goal: Cell): Cell[] => [{ x: goal.x, y: goal.y - 1 }, { x: goal.x + 1, y: goal.y - 1 }];
const goalTrack = (goal: Cell): Cell[] => [goal, { x: goal.x + 1, y: goal.y }];

/** 一堆石頭的形狀；單顆佔四成，其餘兩三格連成塊 */
const SHAPES = [
  [[0, 0]], [[0, 0]], [[0, 0]], [[0, 0]],
  [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [0, 1]],
];

export function createGame(level: Level, rng: () => number = Math.random): Game {
  const int = (n: number) => Math.floor(rng() * n);
  const path = [0, 1, 2, 3].map((x) => ({ x, y: START_ROW }));
  const goal = { x: COLS - 2, y: 2 + int(ROWS - 4) };
  // 起步兩格留空，火車不會一開始就被堵住；出發軌道前一排也留空，樹才不會擋住火車
  const taken = new Set(
    [
      ...path, ...path.map((c) => ({ x: c.x, y: c.y + 1 })), ...startStation, ...goalStation(goal), ...goalTrack(goal),
      { x: 4, y: START_ROW }, { x: 5, y: START_ROW },
    ].map(key),
  );
  const obstacles: Obstacle[] = [];
  const anywhere = () => ({ x: int(COLS + 2 * MARGIN_X) - MARGIN_X, y: int(ROWS + 2 * MARGIN_Y) - MARGIN_Y });
  const add = (kind: Obstacle["kind"], cells: Cell[]) => {
    if (!cells.every((c) => inside(c) && !taken.has(key(c)))) return false;
    cells.forEach((c) => taken.add(key(c)));
    cells.forEach((cell) => obstacles.push({ id: obstacles.length, kind, cell }));
    return true;
  };
  for (let n = 0; n < ROCKS; ) {
    const { x, y } = anywhere();
    if (add("rock", SHAPES[int(SHAPES.length)].map(([dx, dy]) => ({ x: x + dx, y: y + dy })))) n++;
  }
  for (let n = 0; n < TREES; ) if (add("tree", [anywhere()])) n++;
  return { level, obstacles, path, head: 2, wood: level === "hard" ? START_WOOD : 0, goal, connected: false, status: "playing" };
}

export const obstacleAt = (game: Game, cell: Cell) => game.obstacles.find((o) => same(o.cell, cell));

/** 現在可以放鐵軌的格子（不看木材夠不夠） */
export function placeableCells(game: Game): Cell[] {
  if (game.connected || game.status !== "playing") return [];
  const end = game.path[game.path.length - 1];
  const blocked = new Set(
    [...game.path, ...startStation, ...goalStation(game.goal), ...goalTrack(game.goal), ...game.obstacles.map((o) => o.cell)].map(key),
  );
  return [[1, 0], [0, 1], [0, -1], [-1, 0]]
    .map(([dx, dy]) => ({ x: end.x + dx, y: end.y + dy }))
    .filter((c) => inside(c) && !blocked.has(key(c)));
}

export function tap(game: Game, cell: Cell): { game: Game; event: TapEvent } {
  if (game.status !== "playing") return { game, event: null };
  const hit = obstacleAt(game, cell);
  if (hit) {
    const wood = game.level === "hard" && hit.kind === "tree" ? game.wood + 1 : game.wood;
    return { game: { ...game, wood, obstacles: game.obstacles.filter((o) => o !== hit) }, event: "clear" };
  }
  if (!placeableCells(game).some((c) => same(c, cell))) return { game, event: null };
  if (game.level === "hard" && game.wood === 0) return { game, event: "noWood" };
  const connected = adjacent(cell, game.goal);
  return {
    game: {
      ...game,
      wood: game.level === "hard" ? game.wood - 1 : 0,
      path: [...game.path, cell, ...(connected ? goalTrack(game.goal) : [])],
      connected,
    },
    event: "rail",
  };
}

/** 火車走一格；已經在盡頭時決定輸贏 */
export function tick(game: Game): Game {
  if (game.status !== "playing") return game;
  if (game.head < game.path.length - 1) return { ...game, head: game.head + 1 };
  return { ...game, status: game.connected ? "won" : "lost" };
}

/** 接上終點後一路開進站 */
export const arrive = (game: Game): Game => (game.connected ? { ...game, head: game.path.length - 1, status: "won" } : game);
