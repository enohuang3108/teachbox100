// 噪音計的草地：首頁那個世界裡的一塊。溪、木橋、台地、混合林都用同一套，動物從台地後面走出來。
// 怎麼走、佈景擺在哪在 lib/noise/meadow.ts，這裡只負責畫。座標是地景的單位，整塊縮 SCALE。
import * as THREE from "three";
import { blob } from "@/components/home/islands/look";
import { CELL, stream, terraces } from "@/components/home/islands/valley";
import { SCALE } from "@/components/practice/scene";
import { createAnimals } from "./animals";
import { noiseOpening } from "./opening";
import { BRIDGE, EDGE, FENCE, HILLS, ROCKS, STREAM, TREES, createMeadow, groundAt } from "@/lib/noise/meadow";
import { SEGMENTS, zoneOf } from "@/lib/noise/meter";

/** 低一階的草地有多低 */
const DROP = 5;
const PUFFS = 28;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** 遠景與低一階的樹石：x、z、大小、高度 */
const FAR_HILLS = [
  // x、z、寬、深、底、頂
  [-10, -48, 30, 14, 0, 4], [-5, -48, 17, 8, 4, 7.6], [25, -42, 30, 15, 0, 5], [32, -42, 18, 8, 5, 9], [-55, -46, 38, 16, 0, 4.4], [-50, -46, 22, 8, 4.4, 8],
  [-60, -8, 17, 14, 0, 4], [44, -18, 30, 14, 0, 3.4], [-10, -90, 40, 22, 0, 5], [-60, -88, 42, 22, 0, 5],
];
const FAR_TREES = [
  [4, -28, 2], [11, -30, 1.7], [21, -26, 2.3], [27, -30, 1.8], [36, -24, 2.1], [-4, -31, 1.8], [-20, -26, 2.2], [-26, -31, 1.8], [-34, -25, 2.1], [-41, -30, 1.7],
  [-4, -38, 1.9, 4], [12, -37, 2, 4], [18, -39, 1.6, 4], [-1, -45, 2.1, 7.6], [8, -44, 1.8, 7.6], [30, -31, 1.9, 5], [44, -32, 2.1, 5], [37, -39, 2, 9], [47, -38, 1.8, 9],
  [-26, -34, 2, 4.4], [-22, -40, 1.7, 4.4], [-34, -42, 2, 8], [-42, -41, 1.8, 8], [-50, -34, 2, 4.4], [-48, -4, 2.1, 4], [-54, 2, 1.8, 4],
  [50, -10, 2, 3.4], [58, -14, 2.2, 3.4], [-36, 5, 2], [-42, 11, 1.7], [-31, 11, 1.4], [42, 0, 2.1],
  [2, -58, 2], [14, -62, 2.2], [30, -60, 1.9], [-24, -58, 2], [-36, -62, 2.2], [4, -74, 2.2, 5], [16, -76, 1.9, 5], [-28, -74, 2.1, 5], [24, -72, 2, 5], [-6, -80, 2, 5],
];
const HILL_TREES = [[3, -18, 2, 5.6], [10.4, -18.4, 1.7, 5.6], [13.6, -14.4, 1.4, 3], [20.8, -6.4, 1.9, 5.8], [27.5, -6.2, 2.1, 5.8], [32.6, -3.6, 1.6, 3], [-35.6, -9, 2, 5.8], [-28.6, -9.2, 1.7, 5.8], [-24, -5.8, 1.4, 3], [35, 7, 2, 5.6], [42, 8, 1.8, 5.6]];
const LOW_TREES = [[-22, 22, 1.9], [-28, 27, 1.6], [25, 21, 1.8], [31, 27, 2.1], [4, 27, 1.7], [-5, 33, 2], [14, 36, 2.1], [-20, 38, 2.1], [24, 42, 1.8], [2, 45, 1.9], [-27, 50, 2], [12, 53, 2]];
const LOW_ROCKS = [[-6, 20.6, 1.4], [16, 21, 1.6], [-19, 28, 1.3], [9, 24, 1.1], [-1, 39, 1.5], [20, 32, 1.3]];

/** 橋：沿著拱面鋪木板，兩側是厚的弧形梁，欄杆只有低低一排柱子 */
function arch(K, root) {
  const n = 15, half = BRIDGE.width / 2;
  for (let i = 0; i < n; i++) {
    const x = BRIDGE.x + ((i + 0.5) / n - 0.5) * BRIDGE.span, w = BRIDGE.span / n, y = groundAt(x, BRIDGE.z);
    const slope = Math.atan2(groundAt(x + 0.2, BRIDGE.z) - groundAt(x - 0.2, BRIDGE.z), 0.4);
    K.rbox(w * 0.9, 0.3, BRIDGE.width, 0.07, i % 2 ? "#c58a5f" : "#b98255", root, x, y - 0.13, BRIDGE.z).rotation.z = slope;
    for (const s of [-1, 1]) K.box(w * 1.16, 0.75, 0.34, "#935d40", root, x, y - 0.5, BRIDGE.z + s * half).rotation.z = slope;
    if (i % 3 === 1) for (const s of [-1, 1]) K.rbox(0.42, 1.5, 0.42, 0.1, "#a8744c", root, x, y + 0.6, BRIDGE.z + s * half);
  }
}

/** 圓頭的木板條，立在 y = 0，往下多留一截，升起來才不會露出底 */
function picket() {
  const w = 0.39, top = 2.35, shape = new THREE.Shape();
  shape.moveTo(-w, -0.9); shape.lineTo(w, -0.9); shape.lineTo(w, top - w);
  shape.absarc(0, top - w, w, 0, Math.PI, false);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.15);
}

/**
 * @param {any} ctx
 * @param {any} options
 * set 與 hear 收同一種東西 { count, alert, scares, demo, level, limit }；hear 是麥克風每一格的音量，不經過 React
 */
export function meadowPlace({ K, g, theme, still, redraw }, options = {}) {
  const root = new THREE.Group(); root.scale.setScalar(SCALE); g.add(root);
  const low = new THREE.Group(); low.position.y = -DROP; root.add(low);

  // ---------- 地：溪把草地分成兩岸，前緣落到低一階 ----------
  const land = terraces(K, root, SCALE), lower = terraces(K, low, SCALE);
  const west = STREAM.x - STREAM.width / 2, east = STREAM.x + STREAM.width / 2;
  const block = (add, x, z, w, d, from, to, r) => add(x / CELL, z / CELL, w / CELL, d / CELL, from, to, r);
  block(land, west - 85, -95, 85, 95 + EDGE, -DROP - 2, 0, 3.5); block(land, east, -95, 95, 95 + EDGE, -DROP - 2, 0, 3.5);
  // 往北多伸一截，圓角藏在上一階底下
  block(lower, west - 85, EDGE - 20, 85, 80, -12, 0, 3.5); block(lower, east, EDGE - 20, 95, 80, -12, 0, 3.5);
  const waters = [stream(K, root, { x: STREAM.x, north: -95, south: EDGE, fall: DROP + 1.25 }), stream(K, low, { x: STREAM.x, north: EDGE - 20, south: EDGE + 60, fall: 12 })];
  arch(K, root);
  for (const hill of HILLS) {
    let from = 0;
    for (const s of hill.steps) { block(land, s.x, s.z, s.w, s.d, from, s.top, Math.min(2.8, s.d / 2 - 0.1)); from = s.top; }
  }
  for (const [x, z, w, d, from, to] of FAR_HILLS) block(land, x, z, w, d, from, to, 3);
  for (const [x, z, s, y = 0] of [...FAR_TREES, ...HILL_TREES]) K.pine(root, x, z, s, y);
  for (const [x, z, s] of LOW_TREES) K.pine(low, x, z, s);
  for (const [x, z, s] of LOW_ROCKS) K.rock(low, x, z, s);
  for (const [x, z, s] of ROCKS) K.rock(root, x, z, s);
  // 貼地的草斑與沙地，打破棋盤格
  const flat = [blob(1, 2, 0.07).scale(1, 0.02, 1), blob(4, 2, 0.07).scale(1, 0.02, 1)], { sand, moss } = theme.ground;
  [[3, -3.6, 5, 2.4, moss], [9, 5, 4.4, 2.2, moss], [-5.6, 4.4, 2.8, 3.4, moss], [-4.4, -13, 2.4, 4.2, sand], [22, 1.4, 5.6, 1.8, sand], [-20, -9.6, 3.4, 1.8, sand], [-22, 4.6, 4.6, 2.2, moss]]
    .forEach(([x, z, w, d, c], i) => {
      const o = K.mesh(flat[i % 2], K.m(c, { top: c, right: c }), root, x, 0.02, z);
      o.scale.set(w, 1, d); o.castShadow = false;
    });

  // 草地邊的樹會跟著音量搖
  const trees = TREES.map(([x, z, s]) => { const t = K.pine(root, x, z, s); K.bake(t, []); return t; });

  // ---------- 柵欄：24 根就是音量的 24 格，紅旗插在上限的位置 ----------
  const spanX = FENCE.gap * (SEGMENTS - 1), wood = new THREE.Color(K.tone("#c58a5f"));
  for (const y of [0.7, 1.55]) K.box(spanX + 1.5, 0.26, 0.16, "#935d40", root, FENCE.x + spanX / 2, y, FENCE.z - 0.24);
  const rail = K.C.inst(picket(), K.C.mat("#ffffff", { top: "#ffffff", right: "#cfc8c4", tint: 1 }), SEGMENTS, root, true);
  rail.frustumCulled = false;
  const { people } = theme, tint = { quiet: new THREE.Color(people.green), ok: new THREE.Color(people.yellow), loud: new THREE.Color(people.red) };
  const rise = new Float32Array(SEGMENTS), at = new THREE.Matrix4(), color = new THREE.Color();
  const flag = new THREE.Group(); root.add(flag);
  K.cyl(0.15, 0.19, 5.4, "#3b4560", flag, 0, 2.7, 0, 8);
  K.mesh(new THREE.IcosahedronGeometry(0.34, 1), K.m("#f2c14e"), flag, 0, 5.55, 0);
  const cloth = new THREE.Group(); cloth.position.y = 4.5; flag.add(cloth);
  K.box(2.3, 1.45, 0.14, "#e2583a", cloth, 1.2, 0, 0);
  flag.position.set(0, 0, FENCE.z + 0.75);

  // ---------- 動物：造型在 animals.js，姿勢由 meadow.ts 給 ----------
  const { ready, dice, session = {} } = options;
  const animals = createAnimals(K, root), meadow = session.meadow ??= createMeadow({ still, ready, dice });

  // 腳後跟揚起的塵土
  const dust = K.C.inst(blob(2, 1, 0.08), K.C.mat("#ffffff", { top: "#ffffff", right: "#ffffff", tint: 1, noShade: true }), PUFFS, root, true);
  dust.castShadow = dust.receiveShadow = false; dust.frustumCulled = false;
  const puffs = Array.from({ length: PUFFS }, (_, i) => { dust.setColorAt(i, color.set(i % 3 ? theme.ground.sand : theme.ground.moss)); return { x: 0, y: 0, z: 0, size: 0, age: 9, vx: 0, vz: 0 }; });
  let nextPuff = 0, hadAnimals = false;

  /** 畫一格動物，回傳草地上還有沒有東西在動 */
  function drawHerd(t, dt) {
    let any = false;
    const poses = meadow.poses();
    animals.draw(poses, t, still);
    for (const p of poses) {
      any ||= p.visible;
      if (!p.kick) continue;
      for (const s of [-0.5, 0.5]) {
        const u = puffs[nextPuff++ % PUFFS], back = -1.1 * p.kick;
        Object.assign(u, { x: p.x + Math.cos(p.turn) * back + Math.sin(p.turn) * s, z: p.z - Math.sin(p.turn) * back + Math.cos(p.turn) * s, y: 0.25, size: (0.42 + 0.2 * Math.abs(s)) * p.kick, age: 0, vx: -Math.cos(p.turn) * 1.6, vz: Math.sin(p.turn) * 1.6 });
      }
      p.kick = 0;
    }
    puffs.forEach((u, i) => {
      if (u.age < 1) any = true;
      u.age += dt / 0.55; u.x += u.vx * dt; u.z += u.vz * dt; u.y += dt * 1.1;
      const s = u.age < 1 ? u.size * Math.sin(Math.PI * Math.min(1, 0.25 + u.age * 0.75)) * 1.5 : 0;
      dust.setMatrixAt(i, at.makeScale(s, s * 0.8, s).setPosition(u.x, u.y, u.z));
    });
    dust.instanceMatrix.needsUpdate = true;
    const changed = hadAnimals || any;
    hadAnimals = any;
    return changed;
  }

  let live = session.live ?? noiseOpening(), seen = "", drawn = "", mark = null;
  const markAt = (limit) => FENCE.x + ((limit / 100) * SEGMENTS - 0.5) * FENCE.gap;

  /** 柵欄跟上音量，回傳還有沒有在動 */
  function drawFence(dt) {
    const lit = (live.level / 100) * SEGMENTS, k = still ? 1 : 1 - Math.exp(-dt * 18), to = markAt(live.limit);
    let busy = mark === null || Math.abs(to - mark) > 0.01;
    for (let i = 0; i < SEGMENTS; i++) {
      const gap = (still ? Math.round(clamp(lit - i)) : clamp(lit - i)) - rise[i];
      if (Math.abs(gap) > 0.004) busy = true;
      rise[i] += gap * k;
      rail.setMatrixAt(i, at.makeTranslation(FENCE.x + i * FENCE.gap, still ? 0 : rise[i] * 0.6, FENCE.z));
      rail.setColorAt(i, color.copy(wood).lerp(tint[zoneOf(((i + 1) / SEGMENTS) * 100, live.limit)], rise[i]));
    }
    rail.instanceMatrix.needsUpdate = true; rail.instanceColor.needsUpdate = true;
    mark = mark === null || still ? to : mark + (to - mark) * (1 - Math.exp(-dt * 12));
    flag.position.x = mark;
    return busy;
  }

  drawFence(0); drawHerd(0, 0);
  const centre = (x, y, z) => [x * SCALE, y * SCALE, z * SCALE];
  return {
    land: false,
    shots: {
      setup: { f: centre(0.8, 1, -2.5), w: 35 * SCALE, h: 22 * SCALE, el: 33, az: 14, sway: 5 },
      play: { f: centre(1, 0.6, 0), w: 45 * SCALE, h: 28 * SCALE, el: 34, az: 12, tall: { w: 33 * SCALE, el: 42 } },
    },
    moving: [...trees, flag, ...waters.flatMap((w) => w.lines.map((l) => l.line))],
    set(next) { live = session.live ?? next; redraw(); },
    hear(next) { live = session.live = next; },
    tick(t, dt) {
      const key = `${live.count}/${live.alert}/${live.scares}/${live.demo}`;
      if (key !== seen) { seen = key; meadow.change({ count: live.count, alert: live.alert, scares: live.scares, demo: live.demo }); }
      if (meadow.refresh()) { drawn = ""; redraw(); }
      if (still) {
        const next = `${key}/${Math.round((live.level / 100) * SEGMENTS)}/${live.limit}`;
        if (next === drawn) return false;
        drawn = next; drawFence(0); drawHerd(0, 0);
        return true;
      }
      meadow.step(dt);
      const walking = drawHerd(t, dt), moving = drawFence(dt);
      // 草地空著、也沒聲音：什麼都不動，就不用重畫
      if (!walking && !moving) return false;
      for (const w of waters) w.flow(t);
      const over = live.level >= live.limit, wind = live.level / 100;
      trees.forEach((tree, i) => { tree.rotation.z = Math.sin(t * (over ? 13 : 1.4) + i * 1.9) * (over ? 0.05 : 0.012 + wind * 0.03); });
      cloth.rotation.y = Math.sin(t * (over ? 11 : 2.6)) * (over ? 0.5 : 0.28);
      return true;
    },
  };
}
