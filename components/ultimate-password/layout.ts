// 終極密碼的石台怎麼擺、鏡頭怎麼走：three.js 版（engine.js）與自己的引擎（components/ultimate-password-lite/worker.ts）讀同一份，兩邊才長得一樣。
// 只有數字，不碰 three.js，也不碰題庫。

export const DEG = Math.PI / 180, FOV = 24;
/** 方形台面的半邊長、台面高度 */
export const HALF = 11, TOP = 1.95;
/** 浮島的寬、深：島要大到遊玩時從正上方看，整個畫面都還在島上；斜看（設定頁）時才看得到島浮著 */
export const ISLAND_W = 66, ISLAND_D = 54;
/** 洞距最大多少：範圍小時洞不會大到像碗 */
const MAX_PITCH = 2.3;
/** 方洞半邊長占洞距多少：洞之間留寬一點，不密 */
export const HOLE = 0.24;
// 遊玩時跟圈叉、領地戰一樣從正上方看；差 0.1 度讓鏡頭分得出哪邊是上
export const STRAIGHT = 89.9 * DEG;
export const TOUR_DEG = 5;

type Point = [number, number];

/** 數字排成正方形（範圍只能選 36、100、144、324），從左上往右、一排排往下，跟百數表一樣 */
export function grid(count: number) {
  const cols = Math.ceil(Math.sqrt(count)), rows = Math.ceil(count / cols);
  const pitch = Math.min(MAX_PITCH, (HALF * 2 - 2.6) / Math.max(cols, rows));
  const pts = Array.from({ length: count }, (_, i): Point => [((i % cols) - (cols - 1) / 2) * pitch, (Math.floor(i / cols) - (rows - 1) / 2) * pitch]);
  return { pitch, pts, cols, rows };
}
/** 所有洞的外框（洞的中心） */
export const boxOf = ({ pts, cols }: { pts: Point[]; cols: number }) => ({ x0: pts[0][0], x1: pts[Math.min(cols, pts.length) - 1][0], z0: pts[0][1], z1: pts[pts.length - 1][1] });

/** 每個洞稍微歪多少（正負 12 度），固定亂數，重整也一樣；排成格子還看得出一排排 */
export const angleOf = (i: number) => (((((Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1) + 1) % 1) - 0.5) * 0.42;

/** 洞的三層（外緣、內壁、洞底）比台面高多少；光從左前方來，洞底往左下偏，露出右上那條被照亮的內壁 */
export const LAYERS = [{ lift: 0.004, off: 0 }, { lift: 0.008, off: 0 }, { lift: 0.012, off: 0.14 }];
/** 石頭多大 */
export const pebbleSize = (pitch: number) => pitch * HOLE * 0.78;

// ---------- 刻線：平貼在台面上的帶子 ----------
interface Strip { points: Point[]; width: number; closed?: boolean }
/** 刻線的高度；破解時另一份寬 wider 的當光暈 */
export const LINE = { y: TOP + 0.012, wider: 0 }, HALO = { y: TOP + 0.016, wider: 0.34 };

/** 一組帶子合成一個形狀 */
export function ribbon(strips: Strip[], { y, wider }: { y: number; wider: number }) {
  const pos: number[] = [], index: number[] = [];
  let base = 0;
  for (const { points, width: w, closed = false } of strips) {
    const n = points.length, width = w + wider;
    for (let i = 0; i < n; i++) {
      const [x, z] = points[i], prev = points[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], next = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      let tx = next[0] - prev[0], tz = next[1] - prev[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      pos.push(x - tz * width / 2, y, z + tx * width / 2, x + tz * width / 2, y, z - tx * width / 2);
    }
    for (let i = 0; i < (closed ? n : n - 1); i++) { const a = base + i * 2, b = base + ((i + 1) % n) * 2; index.push(a, b, a + 1, a + 1, b, b + 1); }
    base += n * 2;
  }
  return { pos, index };
}

/** 固定的刻線：外圈雙方框、中間一圈符文、洞底下整面的魔法陣 */
export function runes(): Strip[] {
  const circle = (r: number, n = 96) => Array.from({ length: n }, (_, i): Point => [r * Math.sin((i / n) * 2 * Math.PI), -r * Math.cos((i / n) * 2 * Math.PI)]);
  const polygon = (r: number, n: number, turn = 0) => Array.from({ length: n }, (_, i): Point => { const a = (i / n) * 2 * Math.PI + turn; return [r * Math.sin(a), -r * Math.cos(a)]; });
  const square = (h: number): Point[] => [[-h, -h], [h, -h], [h, h], [-h, h]];
  const out: Strip[] = [];
  const strip = (points: Point[], width: number, closed = false) => out.push({ points, width, closed });
  strip(square(HALF - 0.35), 0.18, true); strip(square(HALF - 1.25), 0.12, true); strip(square(HALF - 1.45), 0.06, true);
  // 符文：短刻線、菱形、小圈輪流
  const band = HALF - 0.8;
  for (let i = 0, t = -band + 0.7; t < band - 0.5; t += 1.4, i++) {
    for (const [cx, cz, nx, nz] of [[t, -band, 0, 1], [band, t, 1, 0], [-t, band, 0, 1], [-band, -t, 1, 0]]) {
      if (i % 3 === 0) strip([[cx - nx * 0.28, cz - nz * 0.28], [cx + nx * 0.28, cz + nz * 0.28]], 0.09);
      else if (i % 3 === 1) strip(polygon(0.2, 4).map(([x, z]) => [x + cx, z + cz]), 0.06, true);
      else strip(circle(0.13, 12).map(([x, z]) => [x + cx, z + cz]), 0.05, true);
    }
  }
  // 大圓、六芒星
  strip(circle(HALF - 1.6, 160), 0.1, true); strip(polygon(HALF - 1.6, 3), 0.11, true); strip(polygon(HALF - 1.6, 3, Math.PI), 0.11, true);
  return out;
}

/** 每一排刻一道溝，把一排洞串起來 */
export function grooves({ pts, pitch, cols, rows }: ReturnType<typeof grid>): Strip[] {
  return Array.from({ length: rows }, (_, row) => {
    const first = pts[row * cols], last = pts[Math.min(pts.length, (row + 1) * cols) - 1];
    return { points: [[first[0] - pitch * 0.5, first[1]], [last[0] + pitch * 0.5, first[1]]], width: Math.max(0.05, pitch * 0.07) };
  });
}

// ---------- 破解演出 ----------
/** 時間軸（ms，從石頭落進洞算）；改了要一起改 WinCelebration.tsx 的 OPEN_MS */
export const SOLVE = { ignite: 1900, gap: 170, link: 80 };
/** 立石與連線各幾根，決定光圈幾時開始連、幾時連完（開鎖聲與「破解成功！」出來的時候） */
export const PILLARS = 9;
export const LINK_AT = SOLVE.ignite + PILLARS * SOLVE.gap + 100;
export const DONE_AT = LINK_AT + PILLARS * SOLVE.link + 120;

interface Shot { f: [number, number, number]; az: number; el: number; d: number }
/**
 * 破解運鏡：特寫那個洞 → 壓低繞著石台走、看立石一根根亮 → 升高看整圈光。
 * 關鍵格之間用 Catmull-Rom 串起來，一路連續不停頓。from 是開始那一刻的鏡頭，x、z 是密碼那個洞。
 */
export function cine(e: number, { from, x, z, pitch, fit }: { from: Shot; x: number; z: number; pitch: number; fit: (w: number, h: number) => number }): Shot {
  const keys = [
    [0, ...from.f, from.az, from.el, Math.log(from.d)],
    [1100, x, TOP, z, 0, 58 * DEG, Math.log(fit(pitch * 5, pitch * 5))],
    [SOLVE.ignite, 0, TOP + 0.6, 0, 65 * DEG, 20 * DEG, Math.log(fit(HALF * 2.2, HALF * 1.1))],
    [LINK_AT, 0, TOP + 0.9, 0, -40 * DEG, 15 * DEG, Math.log(fit(HALF * 2, HALF))],
    [DONE_AT + 900, 0, TOP + 2.4, 0, -20 * DEG, 40 * DEG, Math.log(fit(HALF * 2.7, HALF * 2))],
  ];
  const last = keys.length - 1, at = Math.min(e, keys[last][0]);
  let i = 0; while (i < last - 1 && at > keys[i + 1][0]) i++;
  const u = Math.min(1, Math.max(0, (at - keys[i][0]) / (keys[i + 1][0] - keys[i][0])));
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(last, i + 2)];
  const cr = (j: number) => 0.5 * (2 * k1[j] + (-k0[j] + k2[j]) * u + (2 * k0[j] - 5 * k1[j] + 4 * k2[j] - k3[j]) * u * u + (-k0[j] + 3 * k1[j] - 3 * k2[j] + k3[j]) * u * u * u);
  return { f: [cr(1), cr(2), cr(3)], az: cr(4), el: cr(5), d: Math.exp(cr(6)) };
}

// ---------- 洞上的按鈕 ----------
/** 按鈕多大（一個洞距在畫面上 px 的幾成）時，n 號洞的數字用多大的字：洞夠大每個都寫；太密只寫整十與範圍兩端，當路標 */
export function numberFont(size: number, rangeLow: number, rangeHigh: number) {
  const every = size >= 26, font = `${every ? Math.min(size * 0.36, 30) : Math.max(11, size * 0.5)}px`;
  return (n: number) => (every || n % 10 === 0 || n === rangeLow || n === rangeHigh ? font : "0px");
}
export const BUTTON = 0.94;
