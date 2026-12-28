// 全線通車裡拆不掉的地形：河與湖、高山、村子的房子。跟 models.ts 一樣只有數字，兩種畫法共用
import { COLS, MARGIN_Y, ROWS, key, type Cell, type Wall } from "@/lib/rail-rush/game";
import { at, box, cylinder, dice, ico, tris, type Part } from "./models";
import type { Theme } from "./themes";

type P = [number, number];

// ---------- 河與湖 ----------
/** 沿著一片格子的外緣走一圈，回傳轉角（格子座標，左上角是格子本身的座標）；水面在行進方向的右手邊 */
function outline(cells: Cell[]) {
  const wet = new Set(cells.map(key)), has = (x: number, y: number) => wet.has(`${x},${y}`);
  const edges = new Map<string, P[]>();
  const add = (a: P, b: P) => edges.set(`${a}`, [...(edges.get(`${a}`) ?? []), b]);
  for (const { x, y } of cells) {
    if (!has(x, y - 1)) add([x, y], [x + 1, y]);
    if (!has(x + 1, y)) add([x + 1, y], [x + 1, y + 1]);
    if (!has(x, y + 1)) add([x + 1, y + 1], [x, y + 1]);
    if (!has(x - 1, y)) add([x, y + 1], [x, y]);
  }
  const start = cells.reduce((a, c) => (c.y < a.y || (c.y === a.y && c.x < a.x) ? c : a));
  const loop: P[] = [[start.x, start.y]];
  let from = loop[0], to: P = [start.x + 1, start.y];
  while (`${to}` !== `${loop[0]}`) {
    const dx = to[0] - from[0], dy = to[1] - from[1];
    const next = edges.get(`${to}`)!;
    // 兩格只有斜角相碰時先往右轉，才不會把兩片接在一起
    const turn = next.find((n) => n[0] - to[0] === -dy && n[1] - to[1] === dx) ?? next[0];
    if (turn[0] - to[0] !== dx || turn[1] - to[1] !== dy) loop.push(to);
    from = to;
    to = turn;
  }
  return loop;
}

/** 四個方向各往內縮多少（負的是往外長） */
interface Inset { n: number; s: number; side: number }
/** 外緣內縮、轉角削圓、長邊微微起伏，看起來像自然的水岸 */
function shore(loop: P[], inset: Inset, soft: number): P[] {
  const n = loop.length;
  const sideOf = (a: P, b: P): P => (a[1] === b[1] ? [0, b[0] > a[0] ? inset.n : -inset.s] : [b[1] > a[1] ? -inset.side : inset.side, 0]);
  const corners = loop.map((p, i): P => {
    const a = sideOf(loop[(i + n - 1) % n], p), b = sideOf(p, loop[(i + 1) % n]);
    return [p[0] + a[0] + b[0], p[1] + a[1] + b[1]];
  });
  const out: P[] = [];
  corners.forEach((c, i) => {
    const prev = corners[(i + n - 1) % n], next = corners[(i + 1) % n];
    const toward = (q: P, d: number): P => {
      const l = Math.hypot(q[0] - c[0], q[1] - c[1]) || 1, k = Math.min(d, l * 0.48) / l;
      return [c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k];
    };
    const a = toward(prev, soft), b = toward(next, soft);
    out.push(a);
    for (const u of [0.33, 0.67]) out.push([0, 1].map((k) => a[k] * (1 - u) ** 2 + 2 * c[k] * u * (1 - u) + b[k] * u * u) as P);
    out.push(b);
    // 長邊每隔一格左右起伏一點；用格子座標算，內外圈才會一起彎
    const end = toward2(next, corners[(i + 2) % n], c, soft), len = Math.hypot(end[0] - b[0], end[1] - b[1]);
    const steps = Math.floor(len / 0.8);
    for (let s = 1; s < steps; s++) {
      const u = s / steps, x = b[0] + (end[0] - b[0]) * u, y = b[1] + (end[1] - b[1]) * u;
      const w = Math.sin(Math.round(x) * 2.4 + Math.round(y) * 1.7) * 0.07;
      out.push(a[0] === c[0] && b[1] === c[1] ? [x, y + w] : [x + (b[0] === c[0] ? w : 0), y + (b[1] === c[1] ? w : 0)]);
    }
  });
  return out;
}
/** 轉角 c 往 back 那一側削圓的起點 */
function toward2(c: P, _next: P, back: P, d: number): P {
  const l = Math.hypot(back[0] - c[0], back[1] - c[1]) || 1, k = Math.min(d, l * 0.48) / l;
  return [c[0] + (back[0] - c[0]) * k, c[1] + (back[1] - c[1]) * k];
}

/** 多邊形切成三角形（逐耳切除），每三個點一片，都朝上 */
function triangulate(poly: P[]): P[] {
  const cross = (a: P, b: P, c: P) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const area = poly.reduce((sum, p, i) => sum + p[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * p[1], 0);
  const left = area > 0 ? [...poly] : [...poly].reverse(), out: P[] = [];
  while (left.length > 3) {
    const i = left.findIndex((b, k) => {
      const a = left[(k + left.length - 1) % left.length], c = left[(k + 1) % left.length];
      if (cross(a, b, c) <= 1e-9) return false;
      return !left.some((p) => p !== a && p !== b && p !== c && cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0);
    });
    const k = Math.max(0, i);
    out.push(left[(k + left.length - 1) % left.length], left[k], left[(k + 1) % left.length]);
    left.splice(k, 1);
  }
  return [...out, ...left];
}
const sheet = (g: Part[], poly: P[], y: number, color: string) =>
  // 格子座標換成場景座標；順序反過來，正面才朝上
  tris(g, triangulate(poly).reverse().flatMap(([x, z]) => [x - COLS / 2, y, z - ROWS / 2]), color);

/** 流到地圖邊的河再往外畫幾格，寬螢幕與平板拖到邊緣才不會看到河斷掉 */
const BEYOND = 7;
function water(cells: Cell[], theme: Theme) {
  const g: Part[] = [], c = theme.water;
  const all = cells.flatMap((cell) => {
    const out = cell.y === -MARGIN_Y ? -1 : cell.y === ROWS + MARGIN_Y - 1 ? 1 : 0;
    return [cell, ...(out ? Array.from({ length: BEYOND }, (_, i) => ({ x: cell.x, y: cell.y + out * (i + 1) })) : [])];
  });
  const loop = outline(all);
  // 地面是平的，凹下去是畫出來的：鏡頭在南邊，所以只看得到北岸的土壁，水面往南靠
  sheet(g, shore(loop, { n: -0.06, s: -0.1, side: -0.08 }, 0.5), 0.012, c.bank);
  sheet(g, shore(loop, { n: 0.06, s: 0.05, side: 0.06 }, 0.44), 0.02, c.wall);
  sheet(g, shore(loop, { n: 0.24, s: 0.05, side: 0.09 }, 0.42), 0.028, c.shallow);
  sheet(g, shore(loop, { n: 0.4, s: 0.18, side: 0.23 }, 0.34), 0.036, c.deep);

  const wet = new Set(all.map(key)), dry = (x: number, y: number) => !wet.has(`${x},${y}`);
  for (const cell of all) {
    const { x, z } = at(cell), rnd = dice(cell.x * 71 + cell.y * 37 + 5000);
    const edge = { w: dry(cell.x - 1, cell.y), e: dry(cell.x + 1, cell.y), n: dry(cell.x, cell.y - 1), s: dry(cell.x, cell.y + 1) };
    const t = rnd();
    // 水紋：短短兩道，一長一短
    if (t < 0.3) {
      const w = 0.22 + rnd() * 0.12, px = x + (edge.w ? 0.12 : edge.e ? -0.12 : 0), pz = z + (edge.n ? 0.15 : 0);
      box(g, w, 0.012, 0.045, c.glint, px, 0.04, pz);
      box(g, w * 0.5, 0.012, 0.045, c.glint, px + 0.16, 0.04, pz + 0.12);
    } else if (t < 0.46 && !edge.n) {
      // 荷葉（冬天是浮冰）
      for (const [dx, dz, r] of [[-0.12, 0.05, 0.15], [0.13, -0.1, 0.1]]) cylinder(g, r, r, 0.03, c.float, x + dx, 0.05, z + dz, 7);
      if (c.bloom && rnd() < 0.6) ico(g, 0.06, c.bloom, x - 0.12, 0.1, z + 0.05);
    }
    // 岸邊的小石頭與蘆葦，站在水裡、靠著岸
    for (const [on, dx] of [[edge.w, -1], [edge.e, 1]] as const) {
      if (!on) continue;
      const k = rnd(), px = x + dx * 0.4;
      if (k < 0.3) for (const [o, r] of [[-0.14, 0.13], [0.08, 0.09]]) ico(g, r, c.pebble, px + o * 0.3, 0.04, z + o);
      else if (k < 0.52)
        for (let i = 0; i < 4; i++) {
          const h = 0.26 + rnd() * 0.2;
          cylinder(g, 0.012, 0.024, h, c.reed, px + (rnd() - 0.5) * 0.16, h / 2, z + (i - 1.5) * 0.09, 5).r[2] = (rnd() - 0.5) * 0.3;
        }
    }
  }
  return g;
}

// ---------- 高山 ----------
/** 一座峰：一圈一圈往上收，每圈半徑略有出入；最上面兩圈是雪，雪線高高低低 */
function summit(g: Part[], x: number, z: number, rx: number, rz: number, high: number, theme: Theme, rnd: () => number) {
  const { dark, light, snow } = theme.peak, n = 8, turn = rnd() * 6;
  const lean: P = [(rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.16];
  const ring = (r: number, h: number, wobble: number) =>
    Array.from({ length: n }, (_, i): [number, number, number] => {
      const a = turn + (i / n) * Math.PI * 2, k = r * (0.88 + rnd() * 0.24), up = h / high;
      return [x + lean[0] * up + Math.cos(a) * rx * k, h + (i % 2 ? wobble : -wobble), z + lean[1] * up + Math.sin(a) * rz * k];
    });
  const rings = [ring(1, 0, 0), ring(0.8, high * 0.27, 0.05), ring(0.5, high * 0.58, 0.1), ring(0.24, high * 0.84, 0.03)];
  const top: [number, number, number] = [x + lean[0], high, z + lean[1]];
  const colors = [dark, light, snow];
  for (let k = 0; k < 3; k++) {
    const v: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = rings[k][i], b = rings[k][(i + 1) % n], c = rings[k + 1][i], d = rings[k + 1][(i + 1) % n];
      v.push(...a, ...c, ...b, ...b, ...c, ...d);
    }
    tris(g, v, colors[k]);
  }
  tris(g, rings[3].flatMap((a, i) => [...a, ...top, ...rings[3][(i + 1) % n]]), snow);
}
function peak(cells: Cell[], theme: Theme) {
  const g: Part[] = [], rnd = dice(cells[0].x * 131 + cells[0].y * 17 + 9000);
  const xs = cells.map((c) => at(c).x), zs = cells.map((c) => at(c).z);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2;
  const w = Math.max(...xs) - Math.min(...xs) + 1;
  const side = rnd() < 0.5 ? -1 : 1;
  // 主峰加一座矮的肩峰，三格寬的再多一座
  summit(g, x + (w > 2 ? 0 : side * 0.12), z - 0.12, w > 2 ? 0.98 : 0.86, 0.84, 1.75 + rnd() * 0.25, theme, rnd);
  summit(g, x - side * (w / 2 - 0.5), z + 0.38, 0.5, 0.5, 0.85 + rnd() * 0.2, theme, rnd);
  if (w > 2) summit(g, x + side * (w / 2 - 0.55), z + 0.1, 0.56, 0.62, 1.15 + rnd() * 0.2, theme, rnd);
  return g;
}

// ---------- 村子 ----------
/** 屋頂避開車站的紅、藍、黃，才不會認錯站 */
const ROOFS = [["#b9835f", "#d3a380"], ["#e98a92", "#f3aab0"], ["#4f9f98", "#74b9b2"]];
function house(g: Part[], x: number, z: number, rnd: () => number, roof: string[], tall: boolean) {
  const w = 0.72 + rnd() * 0.08, d = 0.6, h = tall ? 0.76 : 0.5, wall = rnd() < 0.5 ? "#fbeed8" : "#f4dfc4";
  box(g, w + 0.08, 0.06, d + 0.08, "#cdbfb4", x, 0.03, z);
  box(g, w, h, d, wall, x, 0.05 + h / 2, z);
  // 山牆：把兩片屋頂底下補滿
  const y = 0.05 + h, rise = 0.32;
  for (const s of [-1, 1]) {
    const px = x + (s * w) / 2, a = [px, y, z + d / 2], b = [px, y, z - d / 2], c = [px, y + rise, z];
    tris(g, s > 0 ? [...a, ...b, ...c] : [...b, ...a, ...c], wall);
  }
  const tilt = Math.atan2(rise, d / 2), slope = Math.hypot(rise, d / 2) + 0.12;
  for (const s of [-1, 1]) box(g, w + 0.16, 0.06, slope, roof[s > 0 ? 0 : 1], x, y + rise / 2 + 0.01, z + s * (d / 4 + 0.03)).r[0] = s * tilt;
  box(g, w + 0.18, 0.05, 0.07, roof[1], x, y + rise + 0.035, z);
  box(g, 0.1, 0.26, 0.1, "#b98a78", x + w * 0.25, y + rise + 0.02, z - 0.1);
  box(g, 0.14, 0.02, 0.14, "#8d6458", x + w * 0.25, y + rise + 0.16, z - 0.1);
  const front = z + d / 2 + 0.01, door = rnd() < 0.5 ? -1 : 1;
  box(g, 0.17, 0.31, 0.03, "#8a5a45", x + door * w * 0.24, 0.21, front);
  const pane = (px: number, py: number) => {
    box(g, 0.18, 0.16, 0.02, "#ffffff", px, py, front);
    box(g, 0.13, 0.11, 0.03, "#7fc4e8", px, py, front + 0.004);
  };
  pane(x - door * w * 0.22, 0.33);
  if (tall) for (const s of [-1, 1]) pane(x + s * w * 0.23, 0.66);
}
/** 菜園：木圍籬裡兩排菜 */
function garden(g: Part[], x: number, z: number, theme: Theme) {
  box(g, 0.74, 0.05, 0.66, theme.dye["#9b6f4c"] ?? "#9b6f4c", x, 0.02, z);
  for (const dz of [-0.17, 0.05]) for (let i = 0; i < 4; i++) ico(g, 0.075, i % 2 ? "#8fc565" : "#f0a04a", x - 0.24 + i * 0.16, 0.09, z + dz);
  for (let i = 0; i < 5; i++) box(g, 0.05, 0.24, 0.05, "#fbeed8", x - 0.38 + i * 0.19, 0.12, z + 0.36);
  box(g, 0.84, 0.04, 0.03, "#fbeed8", x, 0.15, z + 0.36);
}
function village(cells: Cell[], theme: Theme) {
  const g: Part[] = [], rnd = dice(cells[0].x * 53 + cells[0].y * 101 + 7000);
  const first = Math.floor(rnd() * 3), yard = cells.length > 2 ? Math.floor(rnd() * cells.length) : -1;
  cells.forEach((cell, i) => {
    const { x, z } = at(cell);
    if (i === yard) garden(g, x, z, theme);
    else house(g, x + (rnd() - 0.5) * 0.08, z + (rnd() - 0.5) * 0.12, rnd, ROOFS[(first + i) % 3], rnd() < 0.4);
  });
  return g;
}

export const wallModel = ({ kind, cells }: Wall, theme: Theme) => (kind === "water" ? water : kind === "peak" ? peak : village)(cells, theme);
