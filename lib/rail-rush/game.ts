/** 全線通車的規則；3D 與按鈕只呈現這裡的結果。 */

/** 最大的場地（第 4 關起）。前面幾關比較小，見 boardOf；格子座標與 3D 位置一律照這個大小算 */
export const COLS = 18;
export const ROWS = 9;
/** 主要範圍外再留幾格鋪滿螢幕：看得到的格子都能清、能鋪 */
export const MARGIN_X = 5;
export const MARGIN_Y = 6;
export const START_ROW = 4;
export type Mode = "solo" | "team";
/**
 * 開局各有幾份、清一格得幾份。單人全班一起答一題，清一格給得多；多人各答各的，給 1 份。
 * 石頭從第 2 關才用得到（usesStone）。
 */
export const RULES: Record<Mode, { start: number; gain: number }> = { solo: { start: 3, gain: 4 }, team: { start: 3, gain: 1 } };
/** 補給車兩種材料各給幾份 */
export const SUPPLY = 6;
/** 蓋一格橋是鋪一段鐵軌的幾倍材料 */
export const BRIDGE = 5;
/** 第幾關起河和湖能蓋橋 */
export const BRIDGE_STAGE = 4;
export interface Cost { wood: number; stone: number }
/** 第 1 關幾堆石頭、幾棵樹；每過一關各多幾個，到第 6 關為止 */
const ROCKS = { first: 40, more: 4 };
const TREES = { first: 150, more: 10 };
const DENSEST = 6;
/** 倒數完火車再停多久 */
export const HOLD_MS = 20_000;
/** 設定裡的火車速度；整局同一個 */
export const SPEEDS = ["easy", "normal", "hard"] as const;
export type Speed = (typeof SPEEDS)[number];
/** 之後幾毫秒走一格（試玩後再調）。前面多一級：選「簡單」又一直失敗時用 */
const SOLO_MS = [12_000, 9000, 6000, 4500];
/** 多人是除以人數之前的，和最快到多少 */
const TEAM_MS = [[36_000, 3300], [27_000, 2500], [18_000, 1500], [13_000, 1200]];
/** 同一關失敗幾次後慢一級 */
export const EASE_AFTER = 2;
/** crew 是連線的人數：人多材料來得快，火車跟著快；eased 慢一級 */
export function stepMs(mode: Mode, speed: Speed, crew = 1, eased = false) {
  const i = SPEEDS.indexOf(speed) + (eased ? 0 : 1);
  if (mode === "solo") return SOLO_MS[i];
  const [ms, fastest] = TEAM_MS[i];
  return Math.round(Math.max(fastest, ms / Math.max(1, crew)));
}

/** 一局幾關可以選；第 5 關就把玩法都教完，之後混著出現 */
export const STAGE_OPTIONS = [1, 3, 5, 7, 10];
export const DEFAULT_STAGES = 3;
/** 舊的設定可能是別的關數：換成下一個較大的 */
export const nearestStages = (n: number) => STAGE_OPTIONS.find((option) => option >= n) ?? STAGE_OPTIONS.at(-1)!;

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
  mode: Mode;
  /** 第幾關，從 1 開始 */
  stage: number;
  theme: ThemeKey;
  /** 多人連線的地圖才有 */
  origin?: MapSeed;
  obstacles: Obstacle[];
  /** 拆不掉的地形：不能清、不能鋪，只能繞過去 */
  walls: Wall[];
  /** 補給車停在哪；鐵軌鋪到它上下左右就拿到材料，一關一次 */
  supply: Cell | null;
  supplied: boolean;
  /** 中途站前兩格鐵軌的第一格；鋪過其中一格，終點才接得上 */
  midway: Cell | null;
  /** 鐵軌，從出發站排到盡頭 */
  path: Cell[];
  /** 車頭在 path 的第幾格 */
  head: number;
  wood: number;
  stone: number;
  /** 終點站軌道的左格；鐵軌放到這格或右邊那格旁邊就自動接上 */
  goal: Cell;
  connected: boolean;
  status: "playing" | "won" | "lost";
}

export const key = (c: Cell) => `${c.x},${c.y}`;
const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;
const adjacent = (a: Cell, b: Cell) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
const inside = (c: Cell) => c.x >= -MARGIN_X && c.x < COLS + MARGIN_X && c.y >= -MARGIN_Y && c.y < ROWS + MARGIN_Y;

/** 每一關的場地：小的場地鏡頭近、格子大。top 是最上面一排，出發站那排大約在中間 */
export function boardOf(stage: number) {
  const [cols, rows] = stage === 1 ? [12, 7] : stage === 2 ? [14, 8] : stage === 3 ? [16, 9] : [COLS, ROWS];
  return { cols, rows, top: START_ROW - Math.floor(rows / 2) };
}
/** 大螢幕上整格看得到的範圍。樹石整張地圖都能清；多人時鐵軌只鋪在這裡面，全班才看得到火車 */
export function onBoard(stage: number, c: Cell) {
  const { cols, rows, top } = boardOf(stage);
  return c.x >= -1 && c.x <= cols && c.y >= top && c.y < top + rows;
}
/** 這一格在不在鋪得到的範圍 */
const railable = (game: Pick<Game, "mode" | "stage">, c: Cell) => (game.mode === "team" ? onBoard(game.stage, c) : inside(c));

/** 出發站與終點站的房子（鐵軌後方那一排） */
export const startStation: Cell[] = [{ x: 1, y: START_ROW - 1 }, { x: 2, y: START_ROW - 1 }];
export const goalStation = (goal: Cell): Cell[] => [{ x: goal.x, y: goal.y - 1 }, { x: goal.x + 1, y: goal.y - 1 }];
/** 終點站左邊：火車從這裡直直開進站。空著不放東西，也一定有路走到，老師才看得出要從哪裡接 */
export const goalEntry = (goal: Cell): Cell[] => [{ x: goal.x - 1, y: goal.y }, { x: goal.x - 2, y: goal.y }];
/** 站前兩格鐵軌：終點站與中途站一樣 */
export const goalTrack = (goal: Cell): Cell[] => [goal, { x: goal.x + 1, y: goal.y }];
const NEAR = [[1, 0], [0, 1], [0, -1], [-1, 0]];
const around = ({ x, y }: Cell): Cell[] => NEAR.map(([dx, dy]) => ({ x: x + dx, y: y + dy }));

/** 一堆石頭的形狀；單顆佔四成，其餘兩三格連成塊 */
const SHAPES = [
  [[0, 0]], [[0, 0]], [[0, 0]], [[0, 0]],
  [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [0, 1]],
];

/** 從 from 走到 done 的最短路，不含 from；blocked 是走不過去的格子（樹石清得掉，不算）。走不到是 null */
function route(from: Cell, done: (c: Cell) => boolean, blocked: Set<string>, allowed: (c: Cell) => boolean): Cell[] | null {
  if (done(from)) return [];
  const came = new Map<string, Cell | null>([[key(from), null]]);
  const queue = [from];
  for (const at of queue)
    for (const c of around(at)) {
      if (came.has(key(c)) || blocked.has(key(c)) || !allowed(c)) continue;
      came.set(key(c), at);
      if (!done(c)) { queue.push(c); continue; }
      const path: Cell[] = [];
      for (let step: Cell | null = c; step && step !== from; step = came.get(key(step))!) path.unshift(step);
      return path;
    }
  return null;
}
/** 最少要鋪幾格；有中途站就先到那裡再到終點，不踩到自己鋪過的。找不到路是 null */
function railsNeeded(from: Cell, goal: Cell, midway: Cell | null, blocked: Set<string>, allowed: (c: Cell) => boolean): number | null {
  // 算到車站左邊那格，不算從下面繞上來的
  const [entry] = goalEntry(goal), atGoal = (c: Cell) => same(c, entry);
  if (!midway) return route(from, atGoal, blocked, allowed)?.length ?? null;
  const totals = goalTrack(midway).flatMap((stop) => {
    const there = route(from, (c) => same(c, stop), blocked, allowed);
    const on = there && route(stop, atGoal, new Set([...blocked, key(from), ...there.map(key)]), allowed);
    return on ? [there.length + on.length] : [];
  });
  return totals.length ? Math.min(...totals) : null;
}
/** 橋不算的話，還要鋪幾格才到得了終點；怎麼走都到不了是 null */
export function railsLeft(game: Game) {
  return railsNeeded(game.path[game.path.length - 1], game.goal, passed(game) ? null : game.midway, new Set(solidOf(game).map(key)), (c) => railable(game, c));
}
/** 蓋不了橋時鋪不過去的格子，不含樹石 */
const solidOf = (game: Game): Cell[] => [
  ...game.path, ...game.walls.flatMap((w) => w.cells), ...startStation, ...goalStation(game.goal), ...goalTrack(game.goal),
  ...(game.supply ? [game.supply] : []), ...(game.midway ? goalStation(game.midway) : []),
];

/** 比沒有地形的時候最多多繞幾格 */
const DETOUR_MOST = 12;
/** 每關中間擋幾道（最少、最多），至少要多繞幾格 */
const barriersOf = (stage: number) =>
  stage === 1 ? { lanes: [1, 1], least: 2 } : stage === 2 ? { lanes: [1, 2], least: 2 } : stage === 3 ? { lanes: [2, 2], least: 4 } : { lanes: [2, 3], least: stage === BRIDGE_STAGE ? BRIDGE + 1 : 4 };
interface Land { walls: Wall[]; supply: Cell | null; midway: Cell | null; rails: number }
/**
 * 拆不掉的地形：兩站中間每隔幾欄擋一道（河、湖或一排高山），再散幾座山和小村子，每張地圖三種都有；
 * 補給車與中途站也在這裡擺。排好先找路，一定到得了、而且一定要繞，不合就重排。
 */
function landOf(stage: number, goal: Cell, end: Cell, stations: Cell[], reserved: Set<string>, rng: () => number): Land {
  const int = (n: number) => Math.floor(rng() * n);
  const { rows, top } = boardOf(stage), { lanes: [fewest, most], least } = barriersOf(stage);
  const board = (c: Cell) => onBoard(stage, c);
  /** 地形最右到哪一欄：終點站前面空著 */
  const last = goal.x - 3;
  const solid = stations.map(key), direct = railsNeeded(end, goal, null, new Set(solid), board)!;
  // 第 6 關起補給車、中途站至少一種
  const mixed = stage > 5 ? int(3) : -1;
  const wantSupply = stage === 3 || mixed === 0 || mixed === 2, wantMidway = stage === 5 || mixed === 1 || mixed === 2;
  for (let attempt = 0; attempt < 4000; attempt++) {
    const walls: Wall[] = [], used = new Set(reserved);
    const put = (kind: Wall["kind"], cells: Cell[]) => {
      if (!cells.every((c) => inside(c) && !used.has(key(c)))) return;
      cells.forEach((c) => used.add(key(c)));
      walls.push({ kind, cells });
    };
    // 先佔位子：站前與車子旁邊都要空著
    const spot = (cells: (c: Cell) => Cell[]) => {
      const c = { x: 6 + int(last - 5), y: top + 1 + int(rows - 2) }, all = cells(c);
      if (!all.every((one) => board(one) && !used.has(key(one)))) return null;
      all.forEach((one) => used.add(key(one)));
      return c;
    };
    const midway = wantMidway ? spot((c) => [...goalTrack(c), ...goalStation(c)]) : null;
    const supply = wantSupply ? spot((c) => [c, ...around(c)]) : null;
    if ((wantMidway && !midway) || (wantSupply && !supply)) continue;
    const count = fewest + int(most - fewest + 1);
    // 每道之間留得下鐵軌轉彎，兩站前面都空著
    const lanes = count === 1 ? [6 + int(last - 6)] : count === 2 ? [6 + int(last > 11 ? 2 : 1), last - 2 + int(2)] : [6, 9, 12];
    const flip = int(2), wet = int(count); // 至少一道是水
    lanes.forEach((lane, i) => {
      if (i !== wet && rng() < 0.4) {
        // 一排高山：兩座上下相接
        const y = top + 1 + int(rows - 5);
        for (const at of [y, y + 2]) put("peak", block(lane, at, 2, 2));
      } else put("water", waterAt(stage, lane, last, rng() < 0.3 && stage !== BRIDGE_STAGE ? "lake" : (i + flip) % 2 ? "top" : "bottom", rng));
    });
    // 場上散一座山、一兩個村子；外圍再各放一些當風景
    const somewhere = () => ({ x: 5 + int(last - 4), y: top + int(rows - 1) });
    const outskirts = () => ({ x: int(COLS + 2 * MARGIN_X) - MARGIN_X, y: rng() < 0.5 ? -MARGIN_Y + int(5) : ROWS + 1 + int(4) });
    const mountain = ({ x, y }: Cell) => put("peak", block(x, y, 2 + int(2), 2));
    const village = ({ x, y }: Cell) => put("house", VILLAGES[int(VILLAGES.length)].map(([dx, dy]) => ({ x: x + dx, y: y + dy })));
    mountain(somewhere());
    for (let n = 1 + int(2); n; n--) village(somewhere());
    for (let n = 0; n < 3; n++) mountain(outskirts());
    for (let n = 0; n < 2; n++) village(outskirts());
    if (!WALL_KINDS.every((kind) => walls.some((w) => w.kind === kind && (kind === "water" || w.cells.every(board))))) continue;
    const blocked = new Set([...solid, ...walls.flatMap((w) => w.cells.map(key)), ...(supply ? [key(supply)] : []), ...(midway ? goalStation(midway).map(key) : [])]);
    const rails = railsNeeded(end, goal, midway, blocked, board);
    if (rails === null || rails - direct > DETOUR_MOST) continue;
    // 單人可以從場地外面繞，那樣也要多繞才算
    if (railsNeeded(end, goal, midway, blocked, inside)! - direct < least) continue;
    if (supply && !around(supply).some((c) => route(end, (one) => same(one, c), blocked, board))) continue;
    if (stage === BRIDGE_STAGE && !worthBridge(end, goal, blocked, walls, board, railsNeeded(end, goal, null, blocked, inside)!)) continue;
    return { walls, supply, midway, rails };
  }
  return { walls: [], supply: null, midway: null, rails: direct };
}
/** 蓋一格橋比繞路少鋪很多，才值得考慮；繞路的路本來就在，蓋不蓋都過得去 */
function worthBridge(end: Cell, goal: Cell, blocked: Set<string>, walls: Wall[], board: (c: Cell) => boolean, around: number) {
  return walls.some((w) => w.kind === "water" && w.cells.some((c) => {
    if (!board(c)) return false;
    const open = new Set(blocked);
    open.delete(key(c));
    const over = railsNeeded(end, goal, null, open, board);
    return over !== null && around - over >= BRIDGE + 1;
  }));
}
const block = (x: number, y: number, w: number, h: number): Cell[] =>
  Array.from({ length: w * h }, (_, i) => ({ x: x + (i % w), y: y + Math.floor(i / w) }));
/** 村子的格子：兩三格相鄰，每格一間房子或菜園 */
const VILLAGES = [[[0, 0], [1, 0]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 1]]];
/** 一道水：從上緣流下來、從下緣流上來，或是中間一座湖 */
function waterAt(stage: number, lane: number, last: number, kind: "lake" | "top" | "bottom", rng: () => number): Cell[] {
  const int = (n: number) => Math.floor(rng() * n);
  const { rows, top } = boardOf(stage);
  const water = new Map<string, Cell>(), add = (x: number, y: number) => water.set(key({ x, y }), { x, y });
  if (kind === "lake") {
    // 兩格寬，頭尾各缺一角、一側凸出兩格高的一塊，像腰子不像十字
    const from = top + 1 + int(rows - 6), to = from + 3 + int(rows - 6);
    const bulge = from + 1 + int(to - from - 2), side = lane + 2 <= last ? lane + 2 : lane - 1;
    for (let y = from; y <= to; y++)
      for (const x of y === from ? [lane + 1] : y === to ? [lane] : y === bulge || y === bulge + 1 ? [lane, lane + 1, side] : [lane, lane + 1]) add(x, y);
    return [...water.values()];
  }
  // 教架橋那關的河又長又窄：繞過去很遠，蓋一格就能過
  const [reach, wide] = stage === BRIDGE_STAGE ? [6 + int(3), 1] : [3 + int(rows - 5), 1 + int(2)];
  const from = kind === "bottom" ? top + rows - reach : -MARGIN_Y, to = kind === "bottom" ? ROWS + MARGIN_Y - 1 : top + reach - 1;
  let x = lane;
  for (let y = from; y <= to; y++) {
    for (let w = 0; w < wide; w++) if (x + w <= last) add(x + w, y);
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
export function createGame(mode: Mode, rng: () => number = Math.random, stage = 1, avoid?: ThemeKey): Game {
  const int = (n: number) => Math.floor(rng() * n);
  const themes = THEME_KEYS.filter((t) => t !== avoid);
  const theme = stage === 1 ? THEME_KEYS[0] : themes[int(themes.length)];
  const chance = layoutOf(stage, rng);
  const extra = Math.min(stage, DENSEST) - 1;
  const path = [0, 1, 2, 3].map((x) => ({ x, y: START_ROW }));
  const { cols, rows, top } = boardOf(stage);
  const goal = { x: cols - 2, y: top + 2 + int(rows - 4) };
  // 起步兩格留空，火車不會一開始就被堵住；出發軌道前一排也留空，樹才不會擋住火車
  const taken = new Set(
    [
      ...path, ...path.map((c) => ({ x: c.x, y: c.y + 1 })), ...startStation, ...goalStation(goal), ...goalTrack(goal), ...goalEntry(goal),
      { x: 4, y: START_ROW }, { x: 5, y: START_ROW },
    ].map(key),
  );
  const { walls, supply, midway, rails } = landOf(stage, goal, path[3], [...path, ...startStation, ...goalStation(goal), ...goalTrack(goal)], taken, rng);
  const fixed = [...walls.flatMap((w) => w.cells), ...(supply ? [supply, ...around(supply)] : []), ...(midway ? [...goalTrack(midway), ...goalStation(midway)] : [])];
  fixed.forEach((c) => taken.add(key(c)));
  const obstacles: Obstacle[] = [];
  const anywhere = () => ({ x: int(COLS + 2 * MARGIN_X) - MARGIN_X, y: int(ROWS + 2 * MARGIN_Y) - MARGIN_Y });
  const visible = () => ({ x: int(cols + 2) - 1, y: top + int(rows) });
  // 場地裡至少要有這麼多格：不靠補給車也鋪得完，還有剩可以繞路
  const { start, gain } = RULES[mode], enough = Math.ceil((rails * 1.4) / gain) + 3;
  const seen = { tree: 0, rock: 0 };
  const add = (kind: Obstacle["kind"], cells: Cell[]) => {
    if (!cells.every((c) => inside(c) && !taken.has(key(c)))) return false;
    cells.forEach((c) => taken.add(key(c)));
    cells.forEach((cell) => {
      obstacles.push({ id: obstacles.length, kind, cell });
      if (onBoard(stage, cell)) seen[kind]++;
    });
    return true;
  };
  for (let n = 0; n < ROCKS.first + ROCKS.more * extra; ) {
    const must = usesStone(stage) && seen.rock < enough;
    const { x, y } = must ? visible() : anywhere();
    if (!must && rng() > chance.rock({ x, y })) continue;
    if (add("rock", SHAPES[int(SHAPES.length)].map(([dx, dy]) => ({ x: x + dx, y: y + dy })))) n++;
  }
  for (let n = 0; n < TREES.first + TREES.more * extra; ) {
    const must = seen.tree < enough;
    const cell = must ? visible() : anywhere();
    if ((must || rng() <= chance.tree(cell)) && add("tree", [cell])) n++;
  }
  return {
    mode, stage, theme, walls, supply, supplied: false, midway, obstacles, path, head: 2,
    wood: start, stone: usesStone(stage) ? start : 0, goal, connected: false, status: "playing",
  };
}

export const obstacleAt = (game: Game, cell: Cell) => game.obstacles.find((o) => same(o.cell, cell));

/** 第 1 關只用木頭，先學會砍樹鋪軌 */
export const usesStone = (stage: number) => stage > 1;
export const isWater = (game: Game, cell: Cell) => game.walls.some((w) => w.kind === "water" && w.cells.some((c) => same(c, cell)));
/** 鋪在這一格要花多少；水面是蓋橋。不給格子就是一般的一段 */
export function costOf(game: Game, cell?: Cell): Cost {
  const each = cell && isWater(game, cell) ? BRIDGE : 1;
  return { wood: each, stone: usesStone(game.stage) ? each : 0 };
}
/** 經過中途站了沒；沒有中途站就是 true。拆掉站前那段會變回沒經過 */
export const passed = (game: Pick<Game, "midway" | "path">) => !game.midway || goalTrack(game.midway).some((c) => game.path.some((p) => same(p, c)));

/** 現在可以放鐵軌的格子（不看材料夠不夠） */
export function placeableCells(game: Game): Cell[] {
  if (game.connected || game.status !== "playing") return [];
  const bridges = game.stage >= BRIDGE_STAGE;
  const blocked = new Set([...solidOf(game), ...game.obstacles.map((o) => o.cell)].map(key));
  return around(game.path[game.path.length - 1]).filter((c) => railable(game, c) && (!blocked.has(key(c)) || (bridges && isWater(game, c) && !game.path.some((p) => same(p, c)))));
}

/** 材料不夠鋪在這一格：缺哪一種 */
export function shortOf(game: Game, cell?: Cell): "noWood" | "noStone" | null {
  const { wood, stone } = costOf(game, cell);
  return game.wood < wood ? "noWood" : game.stone < stone ? "noStone" : null;
}

export function tap(game: Game, cell: Cell): { game: Game; event: TapEvent } {
  if (game.status !== "playing") return { game, event: null };
  const hit = obstacleAt(game, cell);
  if (hit) {
    const { gain } = RULES[game.mode];
    const wood = game.wood + (hit.kind === "tree" ? gain : 0), stone = game.stone + (hit.kind === "rock" && usesStone(game.stage) ? gain : 0);
    return { game: { ...game, wood, stone, obstacles: game.obstacles.filter((o) => o !== hit) }, event: "clear" };
  }
  if (!placeableCells(game).some((c) => same(c, cell))) return { game, event: null };
  const short = shortOf(game, cell);
  if (short) return { game, event: short };
  const path = [...game.path, cell], cost = costOf(game, cell);
  // 碰到站前哪一格都接得上：從左邊來先進左格，從右邊來就反方向開進去
  const track = goalTrack(game.goal), into = adjacent(cell, track[0]) ? track : adjacent(cell, track[1]) ? track.toReversed() : null;
  const connected = into !== null && passed({ midway: game.midway, path });
  const found = !game.supplied && !!game.supply && adjacent(cell, game.supply) ? SUPPLY : 0;
  return {
    game: {
      ...game,
      wood: game.wood - cost.wood + found,
      stone: game.stone - cost.stone + found,
      supplied: game.supplied || found > 0,
      path: [...path, ...(connected ? into : [])],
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

/** 上一關剩下的材料帶過來，跟這一關開局給的加在一起 */
export const bring = (game: Game, left: Cost): Game => ({ ...game, wood: game.wood + left.wood, stone: usesStone(game.stage) ? game.stone + left.stone : 0 });

/** 接上終點後一路開進站 */
export const arrive = (game: Game): Game => (game.connected ? { ...game, head: game.path.length - 1, status: "won" } : game);
