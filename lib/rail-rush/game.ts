/** 鋪軌大作戰的規則；3D 與按鈕只呈現這裡的結果。 */

/** 兩個車站之間的主要範圍，一定在畫面裡 */
export const COLS = 18;
export const ROWS = 9;
/** 主要範圍外再留幾格鋪滿螢幕：看得到的格子都能清、能鋪 */
export const MARGIN_X = 5;
export const MARGIN_Y = 6;
export const START_ROW = 4;
/**
 * 材料：開局有幾份、一段鐵軌花幾份、清一棵樹得幾份木材、清一格石頭得幾份石頭。
 * easy 不用材料；team（多人）兩種都要，砍樹和挖石頭才都有人做。
 */
export const RULES: Record<Level, { start: Cost; rail: Cost; tree: number; rock: number }> = {
  easy: { start: { wood: 0, stone: 0 }, rail: { wood: 0, stone: 0 }, tree: 0, rock: 0 },
  hard: { start: { wood: 3, stone: 0 }, rail: { wood: 1, stone: 0 }, tree: 2, rock: 0 },
  team: { start: { wood: 3, stone: 3 }, rail: { wood: 1, stone: 1 }, tree: 1, rock: 1 },
};
export interface Cost { wood: number; stone: number }
/** 第 1 關幾堆石頭、幾棵樹；每過一關各多幾個，到第 6 關為止 */
const ROCKS = { first: 40, more: 4 };
const TREES = { first: 150, more: 10 };
const DENSEST = 6;
/** 倒數完火車再停多久、之後幾毫秒走一格（初始值，試玩後調）。答題時火車照開，所以要慢到來得及答；困難要多砍樹，再慢一點 */
export const HOLD_MS = 20_000;
/** crew 是連線的人數：人多材料來得快，火車跟著快 */
export const stepMs = (level: Level, crew = 1) =>
  level === "easy" ? 4500 : level === "hard" ? 6000 : Math.round(Math.max(2500, 27_000 / Math.max(1, crew)));

/** 一局最多幾關 */
export const MAX_STAGES = 10;
export const DEFAULT_STAGES = 3;

/** 設定裡的遊戲難度是 easy、hard；多人連線一律 team */
export type Level = "easy" | "hard" | "team";
/** 場景配色，顏色在 components/rail-rush/themes.ts。第 1 關固定 summer：啟動程式在 React 之前就先畫了 */
export const THEME_KEYS = ["summer", "spring", "autumn", "winter", "canyon", "night"] as const;
export type ThemeKey = (typeof THEME_KEYS)[number];
export type Cell = { x: number; y: number };
/** 一格一個；相鄰的石頭畫面上接成一塊，但要一格一格拆。長什麼樣子由 3D 決定 */
export type Obstacle = { id: number; kind: "tree" | "rock"; cell: Cell };
/** 拆不掉的地形，一片一筆：河或湖、高山、村子的房子 */
export const WALL_KINDS = ["water", "peak", "house"] as const;
export type Wall = { kind: (typeof WALL_KINDS)[number]; cells: Cell[] };
export type TapEvent = "clear" | "rail" | "noWood" | "noStone" | null;

/** 多人連線只傳這三樣，平板自己排出同一張地圖（team.ts） */
export interface MapSeed { seed: number; stage: number; avoid: ThemeKey | null }

export interface Game {
  level: Level;
  /** 第幾關，從 1 開始 */
  stage: number;
  theme: ThemeKey;
  /** 多人連線的地圖才有 */
  origin?: MapSeed;
  obstacles: Obstacle[];
  /** 拆不掉的地形：不能清、不能鋪，只能繞過去 */
  walls: Wall[];
  /** 鐵軌，從出發站排到盡頭 */
  path: Cell[];
  /** 車頭在 path 的第幾格 */
  head: number;
  wood: number;
  stone: number;
  /** 終點站軌道的第一格；鐵軌放到它旁邊就自動接上 */
  goal: Cell;
  connected: boolean;
  status: "playing" | "won" | "lost";
}

export const key = (c: Cell) => `${c.x},${c.y}`;
const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;
const adjacent = (a: Cell, b: Cell) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
const inside = (c: Cell) => c.x >= -MARGIN_X && c.x < COLS + MARGIN_X && c.y >= -MARGIN_Y && c.y < ROWS + MARGIN_Y;

/** 大螢幕上整格看得到的範圍。樹石整張地圖都能清；多人時鐵軌只鋪在這裡面，全班才看得到火車 */
const onBoard = (c: Cell) => c.x >= -1 && c.x <= COLS && c.y >= 0 && c.y < ROWS;
/** 這一格能不能鋪鐵軌 */
export const railable = (level: Level, c: Cell) => (level === "team" ? onBoard(c) : inside(c));
/** 多人時這個範圍內至少要有幾棵樹、幾堆石頭：全鋪完還有剩，可以繞路 */
const ON_BOARD = { tree: 32, rock: 20 };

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

/** 從 from 走到終點軌道旁最少要鋪幾格；blocked 是走不過去的格子（樹石清得掉，不算）。走不到是 null */
function shortest(from: Cell, goal: Cell, blocked: Set<string>, allowed: (c: Cell) => boolean): number | null {
  const seen = new Set([...blocked, key(from)]);
  let edge = [from];
  for (let steps = 1; edge.length; steps++) {
    const next: Cell[] = [];
    for (const { x, y } of edge)
      for (const [dx, dy] of [[1, 0], [0, 1], [0, -1], [-1, 0]]) {
        const c = { x: x + dx, y: y + dy };
        if (seen.has(key(c)) || !allowed(c)) continue;
        if (adjacent(c, goal)) return steps;
        seen.add(key(c));
        next.push(c);
      }
    edge = next;
  }
  return null;
}
/** 還要鋪幾格才到得了終點；被地形和自己的鐵軌圍住、怎麼走都到不了是 null */
export function railsLeft(game: Game) {
  const blocked = [...game.path, ...game.walls.flatMap((w) => w.cells), ...startStation, ...goalStation(game.goal), ...goalTrack(game.goal)];
  return shortest(game.path[game.path.length - 1], game.goal, new Set(blocked.map(key)), (c) => railable(game.level, c));
}

/** 比沒有地形的時候至少、最多多繞幾格 */
const DETOUR = { first: 2, later: 4, most: 12 };
/**
 * 拆不掉的地形：兩站中間每隔幾欄擋一道（河、湖或一排高山），再散幾座山和小村子。
 * 每張地圖三種都有。排好先找路，一定到得了、而且一定要繞，不合就重排。
 */
function wallsOf(stage: number, goal: Cell, end: Cell, stations: Cell[], reserved: Set<string>, rng: () => number): Wall[] {
  const int = (n: number) => Math.floor(rng() * n);
  const solid = stations.map(key), direct = shortest(end, goal, new Set(solid), onBoard)!;
  const least = stage === 1 ? DETOUR.first : DETOUR.later;
  for (let attempt = 0; attempt < 500; attempt++) {
    const walls: Wall[] = [], used = new Set(reserved);
    const put = (kind: Wall["kind"], cells: Cell[]) => {
      if (!cells.every((c) => inside(c) && !used.has(key(c)))) return;
      cells.forEach((c) => used.add(key(c)));
      walls.push({ kind, cells });
    };
    const count = stage === 1 ? 1 + int(2) : 2 + int(2);
    // 每道之間留得下鐵軌轉彎：x 只在 6–13，兩站前面都空著
    const lanes = count === 1 ? [7 + int(5)] : count === 2 ? [6 + int(2), 11 + int(2)] : [6, 9, 12];
    const flip = int(2), wet = int(count); // 至少一道是水
    lanes.forEach((lane, i) => {
      if (i !== wet && rng() < 0.4) {
        // 一排高山：兩座上下相接
        const y = 1 + int(4);
        for (const top of [y, y + 2]) put("peak", block(lane, top, 2, 2));
      } else put("water", waterAt(lane, rng() < 0.3 ? "lake" : (i + flip) % 2 ? "top" : "bottom", rng));
    });
    // 場上散一座山、一兩個村子；外圍再各放一些當風景
    const somewhere = () => ({ x: 5 + int(9), y: int(ROWS - 1) });
    const outskirts = () => ({ x: int(COLS + 2 * MARGIN_X) - MARGIN_X, y: rng() < 0.5 ? -MARGIN_Y + int(5) : ROWS + 1 + int(4) });
    const mountain = ({ x, y }: Cell) => put("peak", block(x, y, 2 + int(2), 2));
    const village = ({ x, y }: Cell) => put("house", VILLAGES[int(VILLAGES.length)].map(([dx, dy]) => ({ x: x + dx, y: y + dy })));
    mountain(somewhere());
    for (let n = 1 + int(2); n; n--) village(somewhere());
    for (let n = 0; n < 3; n++) mountain(outskirts());
    for (let n = 0; n < 2; n++) village(outskirts());
    if (!WALL_KINDS.every((kind) => walls.some((w) => w.kind === kind && w.cells.every(onBoard)) || kind === "water")) continue;
    const steps = shortest(end, goal, new Set([...solid, ...walls.flatMap((w) => w.cells.map(key))]), onBoard);
    if (steps !== null && steps - direct >= least && steps - direct <= DETOUR.most) return walls;
  }
  return [];
}
const block = (x: number, y: number, w: number, h: number): Cell[] =>
  Array.from({ length: w * h }, (_, i) => ({ x: x + (i % w), y: y + Math.floor(i / w) }));
/** 村子的格子：兩三格相鄰，每格一間房子或菜園 */
const VILLAGES = [[[0, 0], [1, 0]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 1]]];
/** 一道水：從上緣流下來、從下緣流上來，或是中間一座湖 */
function waterAt(lane: number, kind: "lake" | "top" | "bottom", rng: () => number): Cell[] {
  const int = (n: number) => Math.floor(rng() * n);
  const water = new Map<string, Cell>(), add = (x: number, y: number) => water.set(key({ x, y }), { x, y });
  if (kind === "lake") {
    // 兩格寬，頭尾各缺一角、一側凸出兩格高的一塊，像腰子不像十字
    const from = 1 + int(3), to = from + 3 + int(3);
    const bulge = from + 1 + int(to - from - 2), side = lane + 2 <= 13 ? lane + 2 : lane - 1;
    for (let y = from; y <= to; y++)
      for (const x of y === from ? [lane + 1] : y === to ? [lane] : y === bulge || y === bulge + 1 ? [lane, lane + 1, side] : [lane, lane + 1]) add(x, y);
    return [...water.values()];
  }
  const reach = 3 + int(4), wide = 1 + int(2);
  const from = kind === "bottom" ? ROWS - reach : -MARGIN_Y, to = kind === "bottom" ? ROWS + MARGIN_Y - 1 : reach - 1;
  let x = lane;
  for (let y = from; y <= to; y++) {
    for (let w = 0; w < wide; w++) if (x + w <= 13) add(x + w, y);
    const drift = int(5) - 2; // 多半直直流，偶爾彎一格；彎的那一列兩格都是水，斜角才不會漏
    const next = Math.max(lane, Math.min(lane + 1, x + (Math.abs(drift) === 2 ? Math.sign(drift) : 0)));
    if (next !== x && y < to) add(next, y);
    x = next;
  }
  return [...water.values()];
}

/** 樹石怎麼散布：回傳某一格放得下的機會 0–1。第 1 關平均散開，之後從三種裡抽 */
function layoutOf(stage: number, rng: () => number): Record<Obstacle["kind"], (c: Cell) => number> {
  const even = () => 1;
  const pick = stage === 1 ? 0 : Math.floor(rng() * 3);
  // 一道彎彎的石頭山脊擋在兩站中間，樹讓開一點
  if (pick === 1) {
    const x = 7 + rng() * 5, wave = rng() * 6.28;
    const near = (c: Cell) => Math.abs(c.x - x - Math.sin(c.y * 0.6 + wave) * 2) < 1.6;
    return { rock: (c) => (near(c) ? 1 : 0.12), tree: (c) => (near(c) ? 0.2 : 1) };
  }
  // 幾片密林，中間是空地
  if (pick === 2) {
    const groves = Array.from({ length: 7 }, () => ({ x: rng() * (COLS + 2 * MARGIN_X) - MARGIN_X, y: rng() * (ROWS + 2 * MARGIN_Y) - MARGIN_Y }));
    return { rock: even, tree: (c) => (groves.some((g) => Math.hypot(g.x - c.x, g.y - c.y) < 3.6) ? 1 : 0.15) };
  }
  return { rock: even, tree: even };
}

/** avoid 是上一關的配色，接著開進下一關時場景才看得出換了 */
export function createGame(level: Level, rng: () => number = Math.random, stage = 1, avoid?: ThemeKey): Game {
  const int = (n: number) => Math.floor(rng() * n);
  const themes = THEME_KEYS.filter((t) => t !== avoid);
  const theme = stage === 1 ? THEME_KEYS[0] : themes[int(themes.length)];
  const chance = layoutOf(stage, rng);
  const extra = Math.min(stage, DENSEST) - 1;
  const path = [0, 1, 2, 3].map((x) => ({ x, y: START_ROW }));
  const goal = { x: COLS - 2, y: 2 + int(ROWS - 4) };
  // 起步兩格留空，火車不會一開始就被堵住；出發軌道前一排也留空，樹才不會擋住火車
  const taken = new Set(
    [
      ...path, ...path.map((c) => ({ x: c.x, y: c.y + 1 })), ...startStation, ...goalStation(goal), ...goalTrack(goal),
      { x: 4, y: START_ROW }, { x: 5, y: START_ROW },
    ].map(key),
  );
  const walls = wallsOf(stage, goal, path[3], [...path, ...startStation, ...goalStation(goal), ...goalTrack(goal)], taken, rng);
  walls.forEach((w) => w.cells.forEach((c) => taken.add(key(c))));
  const obstacles: Obstacle[] = [];
  const anywhere = () => ({ x: int(COLS + 2 * MARGIN_X) - MARGIN_X, y: int(ROWS + 2 * MARGIN_Y) - MARGIN_Y });
  const visible = () => ({ x: int(COLS + 2) - 1, y: int(ROWS) });
  const add = (kind: Obstacle["kind"], cells: Cell[]) => {
    if (!cells.every((c) => inside(c) && !taken.has(key(c)))) return false;
    cells.forEach((c) => taken.add(key(c)));
    cells.forEach((cell) => obstacles.push({ id: obstacles.length, kind, cell }));
    return true;
  };
  for (let n = 0; n < ROCKS.first + ROCKS.more * extra; ) {
    const must = level === "team" && n < ON_BOARD.rock;
    const { x, y } = must ? visible() : anywhere();
    if (!must && rng() > chance.rock({ x, y })) continue;
    if (add("rock", SHAPES[int(SHAPES.length)].map(([dx, dy]) => ({ x: x + dx, y: y + dy })))) n++;
  }
  for (let n = 0; n < TREES.first + TREES.more * extra; ) {
    const must = level === "team" && n < ON_BOARD.tree;
    const cell = must ? visible() : anywhere();
    if ((must || rng() <= chance.tree(cell)) && add("tree", [cell])) n++;
  }
  return { level, stage, theme, walls, obstacles, path, head: 2, ...RULES[level].start, goal, connected: false, status: "playing" };
}

export const obstacleAt = (game: Game, cell: Cell) => game.obstacles.find((o) => same(o.cell, cell));

/** 現在可以放鐵軌的格子（不看木材夠不夠） */
export function placeableCells(game: Game): Cell[] {
  if (game.connected || game.status !== "playing") return [];
  const end = game.path[game.path.length - 1];
  const blocked = new Set(
    [...game.path, ...game.walls.flatMap((w) => w.cells), ...startStation, ...goalStation(game.goal), ...goalTrack(game.goal), ...game.obstacles.map((o) => o.cell)].map(key),
  );
  return [[1, 0], [0, 1], [0, -1], [-1, 0]]
    .map(([dx, dy]) => ({ x: end.x + dx, y: end.y + dy }))
    .filter((c) => railable(game.level, c) && !blocked.has(key(c)));
}

/** 材料不夠再鋪一段：缺哪一種 */
export function shortOf(game: Game): "noWood" | "noStone" | null {
  const { wood, stone } = RULES[game.level].rail;
  return game.wood < wood ? "noWood" : game.stone < stone ? "noStone" : null;
}

export function tap(game: Game, cell: Cell): { game: Game; event: TapEvent } {
  if (game.status !== "playing") return { game, event: null };
  const hit = obstacleAt(game, cell);
  const rules = RULES[game.level];
  if (hit) {
    const wood = game.wood + (hit.kind === "tree" ? rules.tree : 0), stone = game.stone + (hit.kind === "rock" ? rules.rock : 0);
    return { game: { ...game, wood, stone, obstacles: game.obstacles.filter((o) => o !== hit) }, event: "clear" };
  }
  if (!placeableCells(game).some((c) => same(c, cell))) return { game, event: null };
  const short = shortOf(game);
  if (short) return { game, event: short };
  const connected = adjacent(cell, game.goal);
  return {
    game: {
      ...game,
      wood: game.wood - rules.rail.wood,
      stone: game.stone - rules.rail.stone,
      path: [...game.path, cell, ...(connected ? goalTrack(game.goal) : [])],
      connected,
    },
    event: "rail",
  };
}

/** 出發站前一開始就鋪好的那幾格，拆不掉 */
const LAID = 4;
/** 現在拆得掉的那一段：只有盡頭那段，火車還沒開到、也還沒接上車站；沒有是 null */
export function removable(game: Game): Cell | null {
  const last = game.path.length - 1;
  return game.status === "playing" && !game.connected && last >= LAID && last > game.head ? game.path[last] : null;
}
/** 拆掉盡頭那段鐵軌，材料不退 */
export function undo(game: Game, cell: Cell): Game {
  const last = removable(game);
  return last && same(last, cell) ? { ...game, path: game.path.slice(0, -1) } : game;
}

/** 火車走一格；已經在盡頭時決定輸贏 */
export function tick(game: Game): Game {
  if (game.status !== "playing") return game;
  if (game.head < game.path.length - 1) return { ...game, head: game.head + 1 };
  return { ...game, status: game.connected ? "won" : "lost" };
}

/** 接上終點後一路開進站 */
export const arrive = (game: Game): Game => (game.connected ? { ...game, head: game.path.length - 1, status: "won" } : game);
