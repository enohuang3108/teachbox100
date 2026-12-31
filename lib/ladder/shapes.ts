// 彈珠台每局重蓋的形狀：玻璃管、走過的路、有圓角的板子。只算頂點，three.js 版（components/draw/ladder-tubes.js）
// 與自己的引擎（components/draw-lite/machines/ladder.ts）各自包成自己的格式。
type Points = readonly (readonly [number, number])[];
export interface Shape { pos: Float32Array; nor: Float32Array; idx: Uint32Array }

const SIDES = 18;
const direction = (line: Points, i: number) => {
  const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as const;
};

/** 所有管子合成一個形狀：每條中線一圈一圈長出去。最後一條是完整的，其他的接在它上面 */
export function tubeShape(lines: readonly Points[], wide: number): Shape {
  // 接在橫管上的細一點點，接頭那段才會整個藏進橫管裡
  const full = lines[lines.length - 1];
  const rings = lines.reduce((n, l) => n + l.length, 0);
  const pos = new Float32Array(rings * SIDES * 3), nor = new Float32Array(rings * SIDES * 3), idx = new Uint32Array((rings - lines.length) * SIDES * 6);
  let o = 0, k = 0;
  // 每條再差一點點，交會的地方兩層玻璃才不會搶著畫、閃出雜點
  lines.forEach((line, nth) => line.forEach(([x, y], i) => {
    const [dx, dy] = direction(line, i), sx = -dy, sy = dx, base = o / 3, radius = wide * (line === full ? 1 : 0.985 - nth * 0.001);
    for (let s = 0; s < SIDES; s++, o += 3) {
      const t = (s / SIDES) * Math.PI * 2, c = Math.cos(t), d = Math.sin(t);
      nor[o] = sx * c; nor[o + 1] = sy * c; nor[o + 2] = d; pos[o] = x + sx * c * radius; pos[o + 1] = y + sy * c * radius; pos[o + 2] = d * radius;
      if (i) { const n = (s + 1) % SIDES, p = base - SIDES; idx[k++] = p + s; idx[k++] = p + n; idx[k++] = base + s; idx[k++] = base + s; idx[k++] = p + n; idx[k++] = base + n; }
    }
  }));
  return { pos, nor, idx };
}

/** 走過的路：沿著中線的一條帶子，每一段 6 個索引，只畫走過的那幾段 */
export function trailShape(points: Points, wide: number): Omit<Shape, "nor"> {
  const pos = new Float32Array(points.length * 6), idx = new Uint32Array((points.length - 1) * 6), w = wide / 2;
  points.forEach(([x, y], i) => {
    const [dx, dy] = direction(points, i), nx = -dy * w, ny = dx * w;
    pos.set([x + nx, y + ny, 0, x - nx, y - ny, 0], i * 6);
    if (i) idx.set([i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1], (i - 1) * 6);
  });
  return { pos, idx };
}

/** 圓角的板子，立在 xy 平面、厚度往 +z：跟 components/cannon/toon.js 的 slab（轉成立著）一樣。一個三角形三個頂點，平面著色用 */
export function plateShape(w: number, h: number, thick: number, r: number) {
  const x = w / 2, y = h / 2, ring: [number, number][] = [];
  const corners = [[[x - r, -y], [x, -y], [x, r - y]], [[x, y - r], [x, y], [x - r, y]], [[r - x, y], [-x, y], [-x, y - r]], [[-x, r - y], [-x, -y], [r - x, -y]]];
  for (const [a, b, c] of corners) for (let i = 0; i <= 8; i++) { const t = i / 8, u = 1 - t; ring.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]); }
  const pos: number[] = [], [ox, oy] = ring[0];
  ring.forEach(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length];
    pos.push(ax, ay, 0, bx, by, 0, bx, by, thick, ax, ay, 0, bx, by, thick, ax, ay, thick);
    if (i && i < ring.length - 1) pos.push(ox, oy, thick, ax, ay, thick, bx, by, thick, ox, oy, 0, bx, by, 0, ax, ay, 0);
  });
  return pos;
}
