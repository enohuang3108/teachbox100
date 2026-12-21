// 抽籤島：一座島上放五種抽籤工具，鏡頭在全景、設定、遊戲之間移動。五種都直接在島上玩。
// 抽到誰由呼叫端決定（useWheel、useGacha、LadderBoard、骰子頁），這裡只演出來。模型跟首頁的抽籤島共用。
import * as THREE from "three";
import { createQuality } from "@/lib/three-quality";
import { createToon } from "@/components/cannon/toon";
import { benchAt, clamp, gachaMachine, kit, mix, smooth, wheelStand } from "@/components/home/islands/models";
import { DRAW_SKY } from "@/components/home/stage";
import { BRAND } from "@/lib/design-tokens";
import { ladderTubes } from "./ladder-tubes";
import { ichibanBoard } from "./ichiban-board";
import { diceTray, flagAt, lampAt } from "./models";
import { CANVAS_FAMILY, loadCanvasFont } from "@/lib/canvas-font";

const V3 = THREE.Vector3, DEG = Math.PI / 180, HALF_FOV = Math.tan(13 * DEG);
const FAMILY = CANVAS_FAMILY;
/** 每一台在島上的位置、朝向、大小；tag 是名牌離中心多遠，hit 是點得到的範圍（半寬、高、半深） */
const SPOTS = {
  gacha: { x: 0, z: -9, turn: 0, size: 1, tag: 7, hit: [5, 18.5, 5] },
  wheel: { x: 23, z: -8, turn: -0.2, size: 1.45, tag: 4.6, hit: [4.6, 13, 2.6] },
  ladder: { x: -24, z: -9, turn: 0.2, size: 1, tag: 4, hit: [7, 10.5, 3.4] },
  ichiban: { x: -14, z: 11.5, turn: 0.14, size: 0.58, tag: 3.8, hit: [4, 7.6, 2.4] },
  dice: { x: 15, z: 9.5, turn: -0.12, size: 0.8, tag: 5.6, hit: [5.8, 3.5, 4.2] },
};
const { gacha: GACHA, wheel: WHEEL, ichiban: STALL } = SPOTS, S = WHEEL.size, I = STALL.size;
const MAX_BALLS = 60;

// ---------- 轉盤盤面 ----------
const FACE = 2048, R = 2.7;
const SLICES = ["#f2b632", "#e2583a", "#fff3dc", "#4a86c9"];
/** 四色輪流；最後一格會跟第一格撞色時改用米色 */
const sliceColor = (i, n) => (i === n - 1 && n % 4 === 1 && n > 1 ? SLICES[2] : SLICES[i % 4]);

function paintFace(c, labels) {
  const half = FACE / 2, n = labels.length, slice = (Math.PI * 2) / Math.max(1, n);
  c.setTransform(1, 0, 0, 1, half, half);
  for (let i = 0; i < Math.max(1, n); i++) {
    c.fillStyle = sliceColor(i, n);
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, half, i * slice - Math.PI / 2, (i + 1) * slice - Math.PI / 2 + 0.002); c.fill();
  }
  // 字沿著半徑排，從外緣往中心；格子越窄字越小，長的名字先縮一點，還是放不下才截掉
  const room = half * 0.64, base = Math.min(half * 0.17, slice * half * 0.5);
  c.textBaseline = "middle";
  labels.forEach((label, i) => {
    const size = Math.max(base * 0.62, Math.min(base, room / Math.max(1, [...label].length)));
    c.font = `900 ${size}px ${FAMILY}`;
    let text = label;
    for (let chars = [...label]; chars.length > 1 && c.measureText(text).width > room; ) { chars = chars.slice(0, -1); text = chars.join("") + "…"; }
    const mid = (i + 0.5) * slice, left = mid > Math.PI;
    c.save();
    c.rotate(mid - Math.PI / 2 + (left ? Math.PI : 0));
    c.fillStyle = [SLICES[0], SLICES[2]].includes(sliceColor(i, n)) ? BRAND.ink : BRAND.paper;
    c.textAlign = left ? "left" : "right";
    c.fillText(text, (left ? -1 : 1) * half * 0.88, 0);
    c.restore();
  });
}

function buildWheel(K, g) {
  const { m, mesh, box } = K, { root, wheel, tip } = wheelStand(K, g);
  // 後面的立柱一路接到頂，把指針架在盤面前
  box(0.42, 4, 0.24, "#3b4560", root, 0, 6.3, -0.36); box(0.42, 0.28, 1.1, "#3b4560", root, 0, 8.2, 0.05);
  mesh(new THREE.CylinderGeometry(R, R, 0.36, 96).rotateX(Math.PI / 2), m("#3b4560"), wheel);
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = FACE;
  const ctx = canvas.getContext("2d"), map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const face = new THREE.Mesh(new THREE.CircleGeometry(R * 0.965, 96), new THREE.MeshBasicMaterial({ map })); face.position.z = 0.185; wheel.add(face);
  // 每條分隔線外緣一根小柱，轉過去會撥到指針
  const pegs = K.C.inst(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 10).rotateX(Math.PI / 2), m("#fff3dc"), MAX_BALLS, wheel);
  const pivot = new THREE.Group(); pivot.position.set(0, 8.1, 0.42); root.add(pivot);
  pivot.add(tip); tip.position.set(0, -0.42, 0); tip.scale.set(0.8, 1, 0.6);
  const mat4 = new THREE.Matrix4();
  let count = 1, shown = null, flick = 0;
  return {
    root, wheel, moving: [wheel, pivot],
    paint(labels) {
      const list = labels.slice(0, MAX_BALLS); shown = list; count = Math.max(1, list.length);
      const draw = () => { if (shown !== list) return false; paintFace(ctx, list); map.needsUpdate = true; return true; };
      for (let i = 0; i < count; i++) { const a = (i / count) * Math.PI * 2; pegs.setMatrixAt(i, mat4.makeTranslation(Math.sin(a) * R * 0.93, Math.cos(a) * R * 0.93, 0.26)); }
      pegs.count = list.length > 1 ? count : 0; pegs.instanceMatrix.needsUpdate = true;
      draw();
      // 字型分很多小檔，名單裡的字到了再畫一次
      return loadCanvasFont("900 60px", list.join("") + "…").then(draw, () => false);
    },
    /** deg 是順時針轉了幾度；指針被最近的小柱往右推，過了就彈回來 */
    turn(deg, dt) {
      wheel.rotation.z = -deg * DEG;
      const gap = 360 / count, near = ((((deg + gap / 2) % gap) + gap) % gap) - gap / 2, x = near * DEG * R * 0.93;
      const want = pegs.count && x > -0.08 && x < 0.22 ? (x + 0.08) * 1.5 : 0;
      flick += (want - flick) * (1 - Math.exp(-dt * 40)); pivot.rotation.z = flick;
    },
  };
}

// ---------- 玻璃罩裡的扭蛋：球跟球、球跟罩子的碰撞自己算，沒有動靜就睡著 ----------
function buildBalls(machine) {
  const { IT, IB } = machine.capsules(MAX_BALLS), { GR, CY, r, cols } = machine, FLOOR = 8.3 - CY;
  const balls = [], d = new V3(), mm = new THREE.Matrix4(), at = new V3(), size = new V3(), q = new THREE.Quaternion(), axis = new V3(), tint = new THREE.Color();
  let radius = r, calm = 0;
  const wake = () => { calm = 0; };
  const add = (settled) => {
    const a = Math.random() * 6.28, k = Math.random() * 2.2, p = new V3(Math.cos(a) * k, settled ? Math.random() * 5 - 3 : 2.4 + Math.random(), Math.sin(a) * k);
    balls.push({ p, o: p.clone(), q: new THREE.Quaternion().random(), color: Math.floor(Math.random() * cols.length) });
    wake(); recolor();
  };
  const recolor = () => { balls.forEach((b, i) => IT.setColorAt(i, tint.set(cols[b.color]))); IT.instanceColor.needsUpdate = true; };
  const remove = (b) => { const i = balls.indexOf(b); if (i >= 0) { balls.splice(i, 1); recolor(); wake(); } };
  function substep(h, stir) {
    for (const b of balls) {
      d.copy(b.p).sub(b.o).multiplyScalar(0.985); if (d.length() > 0.35) d.setLength(0.35);
      b.o.copy(b.p); b.p.add(d); b.p.y -= 26 * h * h;
      if (stir > 0) {
        // 旋鈕帶動底盤：繞著圈往上翻
        b.p.x += (-b.p.z * 26 + (Math.random() - 0.5) * 160) * stir * h * h; b.p.z += (b.p.x * 26 + (Math.random() - 0.5) * 160) * stir * h * h;
        if (b.p.y < -0.5) b.p.y += Math.random() * 120 * stir * h * h;
      }
    }
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i].p, b = balls[j].p; d.subVectors(b, a); const l2 = d.lengthSq(), w = radius * 2;
        if (l2 >= w * w) continue;
        const l = Math.sqrt(l2) || 1e-3; d.multiplyScalar((w - l) / l / 2); a.sub(d); b.add(d);
      }
      for (const { p } of balls) { const l = p.length(), max = GR - radius - 0.1; if (l > max) p.multiplyScalar(max / l); if (p.y < FLOOR + radius) p.y = FLOOR + radius; }
    }
  }
  return {
    /** 有幾顆就放幾顆；settled 是一開始就堆好，不從上面掉 */
    setCount(n, settled = false) {
      while (balls.length > n) remove(balls[balls.length - 1]);
      while (balls.length < n) add(settled);
    },
    setTotal(n) { radius = Math.min(r, GR * Math.cbrt(0.34 / Math.max(1, n))); wake(); },
    get count() { return balls.length; },
    /** 最靠近出口的那一顆 */
    lowest: () => balls.reduce((a, b) => (a && a.p.y + Math.hypot(a.p.x, a.p.z) * 0.4 < b.p.y + Math.hypot(b.p.x, b.p.z) * 0.4 ? a : b), null),
    remove,
    /** 回傳還有沒有在動 */
    step(dt, stir) {
      if (stir > 0) wake();
      if (calm > 0.6) return false;
      const n = 2, h = dt / n; let moved = 0;
      for (let k = 0; k < n; k++) substep(h, stir);
      for (const b of balls) { d.subVectors(b.p, b.o); const l = d.length(); moved = Math.max(moved, l); if (l > 0.002) { axis.set(d.z, 0, -d.x); const s = axis.length(); if (s > 1e-4) b.q.premultiply(q.setFromAxisAngle(axis.divideScalar(s), (s * n) / radius)); } }
      calm = moved < 0.012 ? calm + dt : 0;
      balls.forEach((b, i) => { mm.compose(at.copy(b.p).setY(b.p.y + CY), b.q, size.setScalar(radius / r)); IT.setMatrixAt(i, mm); IB.setMatrixAt(i, mm); });
      IT.count = IB.count = balls.length; IT.instanceMatrix.needsUpdate = IB.instanceMatrix.needsUpdate = true;
      return true;
    },
  };
}

// ---------- 鏡頭 ----------
const dirOf = (az, el, o = new V3()) => o.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
/** 機器前方 (x, y, z) 在世界的哪裡 */
const front = (o, x, y, z) => new V3(x, y, z).applyAxisAngle(new V3(0, 1, 0), o.turn).add(new V3(o.x, 0, o.z));
/**
 * f 看哪裡、az／el 從哪邊看（az 0 是正面）、w／h 是要整個放進畫面的大小、sway 是慢慢來回繞的幅度
 * 鍵是 view 或 view:階段
 */
const SHOTS = {
  island: { f: new V3(0, 3.4, 1), az: -6, el: 28, w: 74, tall: { w: 58, el: 48 }, h: 42, sway: 0 },
  "wheel:setup": { f: front(WHEEL, 0, 4.3 * S, 0), az: 4, el: 7, w: 7.5 * S, h: 9.5 * S, sway: 20, turn: WHEEL.turn },
  "wheel:play": { f: front(WHEEL, 0, 5.35 * S, 0), az: 0, el: 2, w: 6 * S, h: 6.4 * S, sway: 0, turn: WHEEL.turn },
  "ladder:setup": { f: front(SPOTS.ladder, -1.2, 6.6, 0), az: 4, el: 7, w: 18.5, h: 14.5, sway: 18, turn: SPOTS.ladder.turn },
  // 看哪裡、多寬多高由 ladder.frame 給，人多時跟著彈珠走
  "ladder:play": { f: new V3(), az: 0, el: 2, w: 0, h: 0, sway: 0, turn: SPOTS.ladder.turn },
  "ichiban:setup": { f: front(STALL, 0.5 * I, 6.6 * I, 0), az: 4, el: 8, w: 17 * I, h: 14.5 * I, sway: 24, turn: STALL.turn },
  // 從布簾底下看進去，再高布簾就擋到最上排的籤
  "ichiban:play": { f: front(STALL, 0, 6.75 * I, I), az: 0, el: 12, w: 12.6 * I, h: 10.6 * I, sway: 0, turn: STALL.turn },
  "dice:setup": { f: front(SPOTS.dice, 0, 1.4, 0), az: 4, el: 34, w: 13, h: 9.5, sway: 18, turn: SPOTS.dice.turn },
  // 從高處看朝上那一面，盤子四周還看得到島
  "dice:play": { f: front(SPOTS.dice, 0, 1, 0), az: 0, el: 50, w: 12, tall: { w: 12, el: 80 }, h: 8.6, sway: 0, turn: SPOTS.dice.turn },
  "gacha:setup": { f: front(GACHA, 0, 8.9, 1), az: 4, el: 9, w: 16, h: 21, sway: 20, turn: GACHA.turn },
  "gacha:ready": { f: front(GACHA, 0, 8.7, 2), az: 0, el: 8, w: 15, h: 20.5, sway: 0, turn: GACHA.turn },
  "gacha:rolling": { f: front(GACHA, 0, 8.2, 3), az: 0, el: 9, w: 15, h: 20, sway: 0, turn: GACHA.turn },
  "gacha:waiting": { f: front(GACHA, 0, 2.6, 8), az: 0, el: 13, w: 8, h: 8, sway: 0, turn: GACHA.turn },
  "gacha:opening": { f: front(GACHA, 0, 4.3, 9), az: 0, el: 13, w: 7.8, h: 8, sway: 0, turn: GACHA.turn },
  "gacha:revealed": { f: front(GACHA, 0, 4.3, 9), az: 0, el: 13, w: 7.8, h: 8, sway: 0, turn: GACHA.turn },
};
const EDGES = /** @type {const} */ (["top", "right", "bottom", "left"]);

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ reducedMotion: boolean, onLost: () => void, onLand: (player: number) => void }} options
 */
export function createDrawEngine(canvas, { reducedMotion: still, onLost, onLand }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(DRAW_SKY);
  const cam = new THREE.PerspectiveCamera(26, 1, 2, 600);
  // 方向光只拿來投影子，明暗由三色平塗決定
  const sun = new THREE.DirectionalLight("#ffffff", 1); sun.position.set(-22, 46, 34); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  // 效能好的裝置照 DPR；記憶體小或跑不動才降畫布像素與陰影（lib/three-quality.ts）
  const quality = createQuality(renderer, { cap: 1.75, lights: [sun], scene });
  Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 36, bottom: -34, near: 1, far: 140 });

  let dirty = true, dead = false;
  const toon = createToon(); toon.sideRight.value.set(0.92, 0, -0.39);
  const K = kit(toon), isle = new THREE.Group(); scene.add(isle);
  K.base(isle, 72, 42, "#b4574e", "#d57f6f", "#7b332f");
  K.mesh(K.slab(64, 34.5, 0.3, 6), K.m("#ece5d3", { top: "#f8f1e0" }), isle, 0, 0, 1.6);
  const redraw = () => { dirty = true; };
  const spot = ({ x, z, turn, size }) => { const g = new THREE.Group(); g.position.set(x, 0.3, z); g.rotation.y = turn; g.scale.setScalar(size); isle.add(g); return g; };
  const machine = gachaMachine(K, spot(GACHA), 0, 0), wheel = buildWheel(K, spot(WHEEL));
  const ladder = ladderTubes(K, spot(SPOTS.ladder), redraw), dice = diceTray(K, spot(SPOTS.dice), redraw), stall = spot(SPOTS.ichiban);
  const board = ichibanBoard(K, stall, scene, redraw); K.bake(stall, board.moving);
  for (const [x, z, s] of [[-33.6, -17, 1.4], [-29.4, -19, 1], [-34.2, -1.5, 1], [-12.4, -18.8, 1.2], [-9, -19.2, 0.8], [10, -18.8, 1.3], [13.4, -19.2, 0.9], [33.4, -17.4, 1.4], [28.6, -19, 1], [34.2, 1.5, 1], [-33.8, 17.8, 1], [33.6, 17.6, 1.1], [-34.4, 13, 0.8], [34.2, -7, 0.8]]) K.round(isle, x, z, s);
  for (const [x, z, s] of [[-34, 8, 0.9], [34, 8.6, 0.8], [-17, -18.8, 0.9], [1.5, 19.5, 0.8]]) K.rock(isle, x, z, s);
  // 椅子、路燈、旗子擺在後排、右緣與骰盤後面，不擋任何一台的鏡頭
  for (const [x, z, turn] of [[12.5, -14.5, 0], [-11, -14.5, 0], [15, 2.6, 0], [30.6, -1, -Math.PI / 2]]) benchAt(K, isle, x, z, turn);
  for (const [x, z] of [[8.2, 2.6], [30.6, 5], [30.4, -13], [8.6, -15.2], [-14.6, -15.2]]) lampAt(K, isle, x, z);
  for (const [x, z, c] of [[-6.6, -18, "#f2b632"], [6.6, -18, "#4a86c9"], [17.4, -18, "#e2583a"], [23, -18, "#f2b632"], [33.6, -11, "#4a86c9"]]) flagAt(K, isle, x, z, c);
  K.bake(isle, [...machine.moving, ...wheel.moving, ...ladder.moving, ...dice.moving, stall]);
  const balls = buildBalls(machine);

  // ---------- 狀態 ----------
  let width = 0, height = 0, free = { top: 0, right: 0, bottom: 0, left: 0 };
  let shot = "", from = null, flyAt = 0, flyMs = 0, pose = null;
  let spin = { from: 0, to: 0, at: 0, ms: 0 }, angle = 0;
  let draw = { phase: "ready", at: 0 }, leaving = null, gone = 0, want = { count: 0, total: 0 }, names = null;
  let players = 2, play = null, rolling = false, hid = 0, lever = null;
  const tags = /** @type {Map<string, HTMLElement>} */ (new Map());

  function goal(t) {
    const s = SHOTS[shot], fw = Math.max(80, width - free.left - free.right), fh = Math.max(80, height - free.top - free.bottom);
    if (shot === "ladder:play" && play) {
      const { x, y, z, w, h } = ladder.frame; s.w = w; s.h = h; s.f.copy(front(SPOTS.ladder, x, 0.3 + y, z));
    }
    // 直立的手機寬度不夠：島的兩側出畫面機器才夠大，從高一點看前後兩排才分得開
    const { w, el } = fh > fw && s.tall ? s.tall : s;
    return {
      f: s.f, el: el * DEG, az: (s.az + (still ? 0 : Math.sin(t * 0.22) * s.sway)) * DEG + (s.turn ?? 0),
      d: Math.max((s.h * height) / fh, (w * height) / fw) / 2 / HALF_FOV,
      ox: (free.right - free.left) / 2 / width, oy: (free.bottom - free.top) / 2 / height,
    };
  }
  const blend = (a, b, k) => ({ f: a.f.clone().lerp(b.f, k), az: mix(a.az, b.az, k), el: mix(a.el, b.el, k), d: Math.exp(mix(Math.log(a.d), Math.log(b.d), k)), ox: mix(a.ox, b.ox, k), oy: mix(a.oy, b.oy, k) });
  function fly(ms) { from = pose; flyAt = performance.now(); flyMs = still || !pose ? 0 : ms; dirty = true; }

  function placeTags() {
    const p = new V3();
    for (const [key, el] of tags) {
      p.copy(front(SPOTS[key], 0, 0.3, SPOTS[key].tag + (height > width ? 1.5 : 0))).project(cam);
      el.style.translate = "none"; el.style.transform = `translate(-50%,-50%) translate(${((p.x + 1) * width) / 2}px,${((1 - p.y) * height) / 2}px)`;
    }
  }

  /** 透明的把手疊在拉桿上，鏡頭動了也跟著 */
  function placeLever() {
    if (!lever || shot !== "ladder:play" || !play) return;
    const [a, b] = ladder.lever().map((p) => p.project(cam)), x = ((a.x + 1) * width) / 2, y = ((1 - b.y) * height) / 2;
    Object.assign(lever.style, { left: `${x}px`, top: `${y}px`, width: `${((b.x - a.x) * width) / 2}px`, height: `${((b.y - a.y) * height) / 2}px` });
    const [m, edge] = ladder.mouth().map((p) => p.project(cam));
    lever.style.setProperty("--mouth-x", String(((m.x + 1) * width) / 2)); lever.style.setProperty("--mouth-y", String(((1 - m.y) * height) / 2)); lever.style.setProperty("--ball", String((edge.x - m.x) * width));
  }

  /** 抽一顆演到第幾秒（machine.pose 的時間軸） */
  function drawTime(now) {
    const s = (now - draw.at) / 1000;
    if (draw.phase === "rolling") return still ? 1.75 : Math.min(1.75, s);
    if (draw.phase === "waiting") return 1.75;
    if (draw.phase === "opening") return still ? 3.2 : Math.min(3.2, 1.85 + s);
    return 3.2;
  }

  function render(now, dt) {
    const t = now / 1000; let busy = dirty; dirty = false;
    // 轉盤：一推就走，尾段拖很長
    const k = spin.ms ? clamp((now - spin.at) / spin.ms) : 1;
    if (k < 1 || angle !== spin.to) { angle = mix(spin.from, spin.to, 1 - (1 - k) ** 3.6); if (k === 1) angle = spin.to; busy = true; }
    wheel.turn(angle, dt);
    // 扭蛋機
    if (draw.phase !== "ready") {
      const s = drawTime(now); machine.pose(s, 0, cam.position); busy = true;
      if (draw.phase === "waiting" && !still) { const w = (((now - draw.at) / 1000) % 1.8) / 0.45; machine.wobble(w < 1 ? Math.sin(w * Math.PI * 4) * 0.14 * (1 - w) : 0); } else machine.wobble(0);
      if (leaving && s > 0.45) { balls.remove(leaving); leaving = null; }
    } else if (gone) {
      const g = still ? 1 : clamp((now - gone) / 350); machine.pose(3.2, smooth(g), cam.position); busy = true;
      if (g === 1) { gone = 0; machine.hide(); }
    }
    if (!leaving) balls.setCount(want.count);
    if (balls.step(Math.max(dt, 0.004), draw.phase === "rolling" && !still && now - draw.at < 900 ? Math.sin(((now - draw.at) / 900) * Math.PI) : 0)) busy = true;
    if (dice.step(now)) busy = true;
    // 彈珠台：設定時一顆一顆示範，開始後照遊戲走
    if (shot === "ladder:setup" && !still) { ladder.demo(players, now); busy = true; }
    else if (shot === "ladder:play" && play) {
      if (busy || rolling) { const r = ladder.play(play, Math.max(80, width - free.left - free.right) / Math.max(80, height - free.top - free.bottom), now, still); rolling = r.busy; busy = true; r.landed.forEach(onLand); }
    }
    else if (busy) ladder.demo(players);
    // 攤子擋在彈珠台前面，看彈珠台時先收掉
    const away = shot.startsWith("ladder") ? 1 : 0;
    if (hid !== away) { hid = still ? away : clamp(hid + Math.sign(away - hid) * dt * 2.5); stall.visible = hid < 1; stall.scale.setScalar(SPOTS.ichiban.size * Math.max(0.001, 1 - smooth(hid))); busy = true; }
    // 鏡頭
    const to = goal(t), f = flyMs ? clamp((now - flyAt) / flyMs) : 1;
    if (f < 1 || (SHOTS[shot].sway && !still)) busy = true;
    pose = f < 1 && from ? blend(from, to, smooth(f)) : to;
    // 拿下來的籤跟著鏡頭走，鏡頭定好才擺
    dirOf(pose.az, pose.el, cam.position).multiplyScalar(pose.d).add(pose.f); cam.lookAt(pose.f);
    const fw = width - free.left - free.right, fh = height - free.top - free.bottom, wide = Math.min(fw * (fw > fh ? 0.62 : 0.84), fh * 1.35, width < 1280 ? fw : width - 600); // 1280 起左邊有獎項卡，票不鑽到底下
    if (board.step(now, cam, pose.d, (wide / height) * 2 * HALF_FOV, still)) busy = true;
    if (!busy) return;
    cam.aspect = width / height; cam.setViewOffset(width, height, pose.ox * width, pose.oy * height, width, height); cam.updateMatrixWorld();
    machine.shineAt(cam.position); placeTags(); placeLever();
    renderer.render(scene, cam);
  }

  let last = performance.now(), raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.033); last = now;
    if (quality.frame(now)) dirty = true;
    if (width > 1 && height > 1 && shot) render(now, dt);
  }
  raf = requestAnimationFrame(frame);
  const lost = (e) => { e.preventDefault(); if (!dead) onLost(); };
  canvas.addEventListener("webglcontextlost", lost);

  const ray = new THREE.Raycaster();
  const hits = Object.entries(SPOTS).map(([key, { x, z, hit: [w, h, d] }]) => ({ key, box: new THREE.Box3(new V3(x - w, 0, z - d), new V3(x + w, h, z + d)) }));

  return {
    /** insets 是畫布四邊被頂列、設定卡蓋住多少 */
    resize(w, h, insets) {
      const sized = w !== width || h !== height, moved = EDGES.some((e) => insets[e] !== free[e]);
      width = w; height = h; free = { ...insets };
      if (w < 2 || h < 2) return;
      if (sized) { quality.size(w, h); dirty = true; }
      if (moved) fly(900);
      // 改大小會清空畫布，當場補畫才不會閃一格
      if (sized && shot) render(performance.now(), 0);
    },
    /** @param {"island" | import("./types").ToolKey} view */
    show(view, started) {
      const next = view === "island" ? view : !started ? `${view}:setup` : view === "gacha" ? `gacha:${draw.phase}` : `${view}:play`;
      if (next === shot) return;
      if (view === "dice") void dice.load();
      const zoom = shot.split(":")[0] !== view, quick = /^gacha:(waiting|opening|ready)/.test(next) && !zoom;
      // 人多時彈珠台縮得很小，影子只算它附近才夠細
      const close = next === "ladder:play", e = close ? 13 : 1; sun.target.position.set(close ? SPOTS.ladder.x : 0, 0, close ? SPOTS.ladder.z : 0); sun.position.set(-22, 46, 34).add(sun.target.position);
      Object.assign(sun.shadow.camera, close ? { left: -e, right: e, top: e, bottom: -e } : { left: -44, right: 44, top: 36, bottom: -34 }); sun.shadow.camera.updateProjectionMatrix();
      shot = next; fly(zoom ? 1500 : quick ? 700 : 900);
    },
    setWheel(labels, rotation, ms) {
      const key = labels.join("\n");
      if (key !== names) { names = key; dirty = true; wheel.paint(labels).then((ok) => { if (ok) dirty = true; }); }
      if (rotation === spin.to) return;
      spin = { from: angle, to: rotation, at: performance.now(), ms: still ? 0 : ms };
    },
    setPlayers(n) { players = n; dirty = true; },
    setDice(view) { dice.set(view, still); dirty = true; },
    setIchiban(view) { board.set(view); dirty = true; },
    loadTicket: board.load,
    peel(k) { board.peel(k); dirty = true; },
    liftTicket(i) { if (board.lift(i)) dirty = true; },
    /** 點到攤子上第幾張籤；沒點到是 null */
    pickTicket(x, y) { ray.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), cam); return board.pick(ray); },
    setLadder(view) { play = view; dirty = true; },
    setLever(el) { lever = el; dirty = true; },
    pullLadder(k) { ladder.pull(k, performance.now()); dirty = true; },
    setGacha({ count, total, phase, label }) {
      if (total !== want.total) balls.setTotal(Math.min(MAX_BALLS, total));
      const first = want.total === 0; want = { count: Math.min(MAX_BALLS, count), total };
      if (first) { balls.setCount(want.count, true); for (let i = 0; i < 240; i++) balls.step(1 / 60, 0); }
      if (phase === draw.phase) return;
      if (phase === "ready") { gone = draw.phase === "revealed" ? performance.now() : 0; leaving = null; if (!gone) machine.hide(); }
      if (phase === "rolling") {
        gone = 0; leaving = balls.lowest(); machine.setLid(leaving?.color ?? 0);
        const write = () => { machine.write(label, { family: FAMILY }); dirty = true; };
        write(); loadCanvasFont("900 60px", label).then(write, () => {});
      }
      draw = { phase, at: performance.now() }; dirty = true;
    },
    /** 名牌跟著機器走 */
    tag(key, el) {
      const old = tags.get(key); if (old) for (const name of ["left", "top", "transform", "translate"]) old.style.removeProperty(name);
      if (el) { el.style.left = el.style.top = "0"; tags.set(key, el); } else tags.delete(key);
      dirty = true;
    },
    pick(x, y) {
      ray.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), cam);
      const at = (h) => ray.ray.intersectBox(h.box, new V3())?.distanceTo(ray.ray.origin) ?? Infinity;
      const [best] = hits.map((h) => ({ key: h.key, d: at(h) })).sort((a, b) => a.d - b.d);
      return best.d < Infinity ? best.key : null;
    },
    dispose() {
      quality.dispose();
      dead = true; cancelAnimationFrame(raf); canvas.removeEventListener("webglcontextlost", lost);
      scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { m.map?.dispose(); m.dispose(); } });
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
