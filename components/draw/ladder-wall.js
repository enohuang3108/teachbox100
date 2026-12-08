// 爬格子的山壁：河道從山頂蜿蜒到山腳，每個人一顆石頭，放下去順著自己的河道滾到底。
// 河道與石頭怎麼動在 lib/ladder/river.ts，這裡只把它畫出來。
import * as THREE from "three";
import { PATH_COLORS } from "@/lib/ladder/colors";
import { buildLadder } from "@/lib/ladder/game";
import { along, carve, createStones } from "@/lib/ladder/river";

const MAX = 30, COLORS = PATH_COLORS.map((c) => new THREE.Color(c));
/** 河道那一塊的高度與離地；寬度跟著版面 */
export const WALL = { high: 8, foot: 1.2, face: 0.75, wide: 17 };
/** 太寬就整面等比縮小，不會撞到旁邊的扭蛋機 */
export const wallScale = (aspect) => Math.min(1, WALL.wide / (WALL.high * aspect));

const BACK = -3, SIDE = 2.6;
const ROCK = ["#b7aed0", "#c6bedb", "#a99fc6", "#d3cce4"].map((c) => new THREE.Color(c)), GRASS_RGB = new THREE.Color("#7cc6a3").toArray(), BANK_RGB = new THREE.Color("#857ba6").toArray();
/** 岩色的交界取旁邊幾點平均，才不會一格一格的 */
const SOFT = [[-1, -0.35], [-0.35, 1], [1, 0.35], [0.35, -1], [0, 0]];
const random = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 大塊大塊的岩面：三角格子，每一片是平的；回傳凸出多少與第幾種岩色 */
function facet(x, y) {
  const u = x / 1.5 + Math.sin(y * 0.9) * 0.22, v = y / 1.15 + Math.sin(x * 0.8) * 0.2, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, up = a + b > 1;
  const h = up ? hash(i + 1, j + 1) + (hash(i, j + 1) - hash(i + 1, j + 1)) * (1 - a) + (hash(i + 1, j) - hash(i + 1, j + 1)) * (1 - b) : hash(i, j) + (hash(i + 1, j) - hash(i, j)) * a + (hash(i, j + 1) - hash(i, j)) * b;
  return { h, tone: Math.floor(hash(i * 2 + (up ? 1 : 0), j + 40) * ROCK.length) };
}

/** 一顆不規則的石頭 */
function boulder() {
  const geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.94 + 0.1 * Math.sin(x * 5.1 + y * 7.7 + z * 3.3); p.setXYZ(i, x * k, y * k, z * k); }
  geo.computeVertexNormals(); return geo;
}

/** 不隨河道變的岩面：凸出多少、岩色、兩側怎麼收。洗格子時版面一樣就沿用，不用每次重算 */
function terrain(saved, W, x0, tall, cols, rows, dx, dy) {
  const key = [W, tall, cols, rows].join();
  if (saved?.key === key) return saved;
  const across = cols + 1, n = across * (rows + 1), total = n + across, make = (k) => new Float32Array(k);
  const it = { key, h: make(n), x: make(n), edge: make(n), rock: make(n * 3), out: make(across), fringe: make(across), pos: make(total * 3), col: make(total * 3), normal: make(total * 3), geometry: new THREE.BufferGeometry() };
  for (let i = 0; i <= cols; i++) { const x = x0 + i * dx; it.out[i] = Math.min(1, Math.max(0, Math.abs(x) - W / 2 - 0.15) / (SIDE - 0.15)); it.fringe[i] = 0.32 + 0.3 * hash(Math.floor(x * 1.7), 3) + 0.1 * Math.sin(x * 3); }
  for (let j = 0, o = 0; j <= rows; j++) for (let i = 0; i <= cols; i++, o++) {
    const x = x0 + i * dx, y = j * dy, out = it.out[i], { h } = facet(x, y); it.h[o] = h;
    // 兩側往後收成山的斜面；山腳寬、山頂窄
    it.edge[o] = Math.min(1, out * (0.75 + 0.5 * (y / tall)) + out * (h - 0.5) * 0.5);
    it.x[o] = out > 0 ? Math.sign(x) * (W / 2 + 0.15 + out * (SIDE - 0.15) * (1.1 - 0.75 * (y / tall) + (h - 0.5) * 0.25)) : x;
    for (const [sx, sy] of SOFT) { const c = ROCK[facet(x + sx * dx, y + sy * dy).tone]; it.rock[o * 3] += c.r / SOFT.length; it.rock[o * 3 + 1] += c.g / SOFT.length; it.rock[o * 3 + 2] += c.b / SOFT.length; }
  }
  const index = new Uint32Array(cols * (rows + 1) * 6);
  for (let j = 0, k = 0; j <= rows; j++) for (let i = 0; i < cols; i++) { const a = j * across + i, c = a + across; index[k++] = a; index[k++] = a + 1; index[k++] = c + 1; index[k++] = a; index[k++] = c + 1; index[k++] = c; }
  it.geometry.setIndex(new THREE.BufferAttribute(index, 1));
  for (const [name, list] of [["position", it.pos], ["color", it.col], ["normal", it.normal]]) it.geometry.setAttribute(name, new THREE.BufferAttribute(list, 3));
  return it;
}

export function ladderWall(K, g) {
  const { m, mesh, C } = K, root = new THREE.Group(); g.add(root);
  const cliff = mesh(new THREE.BufferGeometry(), C.mat("#ece8f4", { top: "#ffffff", right: "#dcd6ea", tint: 1, vertex: 1 }), root);
  const water = mesh(new THREE.PlaneGeometry(1, 1), m("#a9dcec", { top: "#a9dcec", right: "#a9dcec" }), root); water.castShadow = false;
  const pool = mesh(new THREE.BufferGeometry(), m("#a79fc8", { top: "#d0cae2" }), root), pond = mesh(new THREE.BufferGeometry(), m("#a9dcec", { top: "#a9dcec" }), root); pond.castShadow = false;
  const rocks = C.inst(boulder(), C.mat("#ffffff", { top: "#ffffff", right: "#cfc9dc", tint: 1 }), MAX, root, true); rocks.frustumCulled = false;
  const trails = Array.from({ length: MAX }, () => { const o = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); o.frustumCulled = false; root.add(o); return o; });
  const sides = [-1, 1].map((s) => { const o = new THREE.Group(); root.add(o); K.pine(o, 0, -0.4, 1.15); K.pine(o, s * 1.1, 0.7, 0.8); K.rock(o, -s * 0.9, 1.5, 0.8); return o; });
  const mm = new THREE.Matrix4(), at = new THREE.Vector3(), q = new THREE.Quaternion(), axis = new THREE.Vector3(), size = new THREE.Vector3(), grey = new THREE.Color("#b9cfdd");
  let valley = null, run = null, key = "", ground = null, level = 0.2, last = 0, spins = [], demo = { n: 0, ladder: null, at: 0, off: false };

  function build(ladder, aspect) {
    const { high: H, foot: Y } = WALL, W = H * aspect, old = run?.stones, oldRoutes = valley?.routes;
    valley = carve(ladder, W, H, Y);
    const { routes, groove } = valley, half = groove / 2, cell = Math.max(0.045, Math.min(0.085, groove / 6));
    root.scale.setScalar(wallScale(aspect));
    const x0 = -W / 2 - SIDE, wide = W + SIDE * 2, cols = Math.ceil(wide / cell), tall = Y + H + 0.45, rows = Math.ceil(tall / cell), dx = wide / cols, dy = tall / rows, across = cols + 1;
    // 每一格離最近的河道中線多遠；河道頂端往上延伸，從山頂就開口
    const reach = half * 1.9, far = new Float32Array(across * (rows + 1)).fill(reach);
    for (const { points } of routes) {
      const line = [[points[0][0], tall + 1], ...points.filter((_, i) => i % 2 === 0), points[points.length - 1], [points[points.length - 1][0], Y - 0.6]];
      for (let k = 1; k < line.length; k++) {
        const [ax, ay] = line[k - 1], [bx, by] = line[k], vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
        const i1 = Math.min(cols, Math.ceil((Math.max(ax, bx) + reach - x0) / dx)), j1 = Math.min(rows, Math.ceil((Math.max(ay, by) + reach) / dy));
        for (let j = Math.max(0, Math.floor((Math.min(ay, by) - reach) / dy)); j <= j1; j++) for (let i = Math.max(0, Math.floor((Math.min(ax, bx) - reach - x0) / dx)); i <= i1; i++) {
          const px = x0 + i * dx - ax, py = j * dy - ay, t = Math.max(0, Math.min(1, (px * vx + py * vy) / l2)), qx = px - vx * t, qy = py - vy * t, d = Math.sqrt(qx * qx + qy * qy), o = j * across + i;
          if (d < far[o]) far[o] = d;
        }
      }
    }
    // 抹兩次，河道交會的尖角就磨圓
    for (let pass = 0; pass < 2; pass++) { const src = far.slice(); for (let j = 1; j < rows; j++) for (let i = 1; i < cols; i++) { const o = j * across + i; far[o] = (src[o] * 2 + src[o - 1] + src[o + 1] + src[o - across] + src[o + across]) / 6; } }
    // 河道窄就挖淺一點，站在正中間才看得到兩側水裡的顏色
    const depth = Math.min(0.62, groove * 1.25), bumps = Math.min(0.42, (W / ladder.columns) * 0.3), Z = WALL.face; level = Z - depth;
    const n = across * (rows + 1), land = (ground = terrain(ground, W, x0, tall, cols, rows, dx, dy)), { pos, col, normal } = land;
    for (let j = 0, o = 0; j <= rows; j++) for (let i = 0; i <= cols; i++, o++) {
      const x = x0 + i * dx, y = j * dy, h = land.h[o], out = land.out[i], edge = land.edge[o], bank = ease(half * 0.72, half * 1.25 + 0.04, far[o]);
      const surface = Z + h * bumps * (1 - out) + (h - 0.5) * out, bed = level - 0.12, k = o * 3;
      // 山頂高高低低，河道口最低
      const crest = tall - 0.45 + 0.42 * h * bank - out * 1.6, yy = Math.min(y, j === rows ? crest : crest - (rows - j) * 0.002);
      pos[k] = land.x[o]; pos[k + 1] = yy; pos[k + 2] = out >= 1 ? BACK : (bed + (surface - bed) * bank) * (1 - edge) + BACK * edge;
      // 靠近山頂鋪一層草，下緣參差；河岸顏色深一點
      const lawn = ease(0.06, 0, crest - land.fringe[i] - yy), wet = (1 - ease(half * 1.05, half * 1.5 + 0.03, far[o])) * 0.75;
      for (let c = 0; c < 3; c++) { const rock = land.rock[k + c], dry = rock + (GRASS_RGB[c] - rock) * lawn; col[k + c] = dry + (BANK_RGB[c] - dry) * wet; }
      if (j === rows) { const e = (n + i) * 3; pos[e] = land.x[o]; pos[e + 1] = yy; pos[e + 2] = BACK; for (let c = 0; c < 3; c++) col[e + c] = GRASS_RGB[c]; }
    }
    // 法線直接用左右、上下鄰居算，比 computeVertexNormals 快很多
    for (let j = 0, o = 0; j <= rows + 1; j++) for (let i = 0; i <= cols; i++, o++) {
      const l = (i ? o - 1 : o) * 3, r = (i < cols ? o + 1 : o) * 3, d = (j ? o - across : o) * 3, u = (j <= rows ? o + across : o) * 3;
      const ax = pos[r] - pos[l], ay = pos[r + 1] - pos[l + 1], az = pos[r + 2] - pos[l + 2], bx = pos[u] - pos[d], by = pos[u + 1] - pos[d + 1], bz = pos[u + 2] - pos[d + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, s = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      normal[o * 3] = nx * s; normal[o * 3 + 1] = ny * s; normal[o * 3 + 2] = nz * s;
    }
    if (cliff.geometry !== land.geometry) { cliff.geometry.dispose(); cliff.geometry = land.geometry; }
    for (const name of ["position", "color", "normal"]) land.geometry.attributes[name].needsUpdate = true;
    land.geometry.computeBoundingSphere();
    water.scale.set(W, H + Y * 0.6, 1); water.position.set(0, Y * 0.4 + (H + Y * 0.6) / 2 - 0.12, level);
    // 山腳一池水，結果的牌子疊在前緣
    for (const [o, w, d, h] of [[pool, W + 4.6, 4.2, Y * 0.72], [pond, W + 3.6, 3.2, Y * 0.74]]) { o.geometry.dispose(); o.geometry = K.slab(w, d, h, 1.3); o.position.z = 1.2; }
    sides.forEach((o, i) => o.position.set((i ? 1 : -1) * (W / 2 + 4), 0, 0.4));
    routes.forEach(({ points }, player) => {
      const w = groove * 0.34, strip = new Float32Array(points.length * 6), index = [];
      points.forEach(([x, y], i) => {
        const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * w, ny = ((b[0] - a[0]) / l) * w;
        strip.set([x + nx, y + ny, 0, x - nx, y - ny, 0], i * 6); if (i) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
      });
      const o = trails[player]; o.geometry.dispose(); o.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(strip, 3)).setIndex(index); o.material.side = THREE.DoubleSide;
    });
    trails.forEach((o, i) => { o.visible = i < routes.length; });
    run = createStones(valley); rocks.count = routes.length;
    return { old, oldRoutes };
  }

  function place(focus) {
    const { routes, radius: r } = valley;
    run.stones.forEach((stone, player) => {
      const here = along(routes[player], stone.s), hue = COLORS[player % COLORS.length], big = player === focus ? 1.15 : 1, spin = (spins[player] ??= { q: new THREE.Quaternion().setFromAxisAngle(axis.set(0.3, 0.9, 0.3).normalize(), player * 1.7), x: here.x, y: here.y });
      // 還沒放下的停在山頂，到底的半泡在水裡
      const x = here.x - here.ty * stone.u, y = Math.max(WALL.foot + r * 0.5, here.y + here.tx * stone.u) + r * 0.8 * Math.max(0, 1 - stone.s / r);
      const mx = x - spin.x, my = y - spin.y, moved = Math.hypot(mx, my); if (moved > 1e-4 && moved < 2) spin.q.premultiply(q.setFromAxisAngle(axis.set(-my / moved, mx / moved, 0), moved / r)); spin.x = x; spin.y = y;
      rocks.setMatrixAt(player, mm.compose(at.set(x, y, Math.max(level + r * 0.75, WALL.face - r * 0.3) + stone.z), spin.q, size.setScalar(r * big))); rocks.setColorAt(player, hue);
      const trail = trails[player], k = Math.floor((stone.s / routes[player].length) * (routes[player].points.length - 1));
      trail.geometry.setDrawRange(0, k * 6); trail.position.z = level + (player === focus ? 0.06 : 0.015 + player * 0.0012);
      trail.material.color.copy(hue); if (focus !== null && player !== focus) trail.material.color.lerp(grey, 0.5);
    });
    rocks.instanceMatrix.needsUpdate = true; rocks.instanceColor.needsUpdate = true;
  }

  function shape(ladder, aspect) {
    const course = `${ladder.columns}|${ladder.rows.map((row) => row.join()).join(";")}`, next = `${course}|${aspect.toFixed(3)}`;
    if (next === key) return;
    const same = key.startsWith(`${course}|`), { old, oldRoutes } = build(ladder, aspect); key = next; spins = [];
    // 只是視窗變了：石頭留在原本走到的地方
    if (same && old) old.forEach((s, i) => Object.assign(run.stones[i], s, { s: s.done ? valley.routes[i].length : (s.s / oldRoutes[i].length) * valley.routes[i].length }));
  }

  return {
    moving: [root],
    /** 遊戲中：started 放下去的、done 已經揭曉的。回傳還有沒有在動、這次誰到底 */
    play({ ladder, started, done, focus }, aspect, now, still) {
      shape(ladder, aspect); demo.off = true;
      const landed = [];
      for (const p of done) if (!run.stones[p]?.done) run.finish(p);
      for (const p of started) if (run.stones[p] && !run.stones[p].done) { if (still) { run.finish(p); landed.push(p); } else run.release(p); }
      landed.push(...run.advance(Math.min(0.1, Math.max(0, (now - last) / 1000)))); last = now;
      place(focus);
      return { busy: run.stones.some((s) => s.moving), landed };
    },
    /** 還沒開始：幾個人就幾條河道；now 給了就一顆一顆放下去示範 */
    demo(people, now) {
      const n = Math.max(2, Math.min(MAX, people)); if (n !== demo.n) demo = { n, ladder: buildLadder(n, random(41 + n)), at: 0, off: true };
      if (demo.off) { key = ""; demo.off = false; demo.at = now ?? 0; }
      shape(demo.ladder, 1.25);
      if (now !== undefined) {
        const gap = Math.min(0.5, 4 / n), t = (now - demo.at) / 1000;
        for (let i = 0; i < n; i++) if (t > 0.8 + i * gap) run.release(i);
        run.advance(Math.min(0.1, Math.max(0, (now - last) / 1000))); last = now;
        if (t > 0.8 + n * gap + 2 && run.stones.every((s) => s.done)) { demo.rest ??= now; if (now - demo.rest > 1500) { demo.rest = undefined; demo.off = true; } }
      }
      place(null);
    },
  };
}
