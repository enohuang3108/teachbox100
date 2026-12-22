// 抽籤島：一座島上放五種抽籤工具，鏡頭在全景、設定、遊戲之間移動。五種都直接在島上玩。
// 抽到誰由呼叫端決定（useWheel、useGacha、LadderBoard、骰子頁），這裡只演出來。模型跟首頁的抽籤島共用。
import * as THREE from "three";
import { createQuality } from "@/lib/three-quality";
import { createToon } from "@/components/cannon/toon";
import { benchAt, clamp, gachaMachine, kit, smooth, wheelStand } from "@/components/home/islands/models";
import { DRAW_SKY } from "@/components/home/stage";
import { createBalls, pageSeed } from "@/lib/draw/balls";
import { ladderTubes } from "./ladder-tubes";
import { ichibanBoard } from "./ichiban-board";
import { diceTray, flagAt, lampAt } from "./models";
import { CANVAS_FAMILY, loadCanvasFont } from "@/lib/canvas-font";
import { FACE, paintFace, paintPaper } from "./faces";
import { blend, drawTime, flickAt, flightOf, FOV, goalOf, HALF_FOV, MAX_BALLS, openHeight, openWidth, pegAt, pickMachine, shotOf, SPOTS, spinAt, stirAt, sunOf, sways, tagAt, ticketWidth, WHEEL_R, wobbleAt } from "./layout";

const V3 = THREE.Vector3, DEG = Math.PI / 180, R = WHEEL_R;

// ---------- 轉盤 ----------
/** 匯出時代替寫字的畫布：字是執行時畫的，不放進場景檔 */
export const blank = () => new THREE.CanvasTexture(Object.assign(document.createElement("canvas"), { width: 1, height: 1 }));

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
    exports: () => {
      Object.assign(face, { name: "face" }).material.map = blank(); Object.assign(pegs, { name: "pegs" }).count = 1;
      return { dyn: [{ o: wheel, role: "wheel", merge: true }, { o: pivot, role: "pointer", merge: true }] };
    },
    paint(labels) {
      const list = labels.slice(0, MAX_BALLS); shown = list; count = Math.max(1, list.length);
      const draw = () => { if (shown !== list) return false; paintFace(ctx, list, CANVAS_FAMILY); map.needsUpdate = true; return true; };
      for (let i = 0; i < count; i++) pegs.setMatrixAt(i, mat4.makeTranslation(...pegAt(i, count)));
      pegs.count = list.length > 1 ? count : 0; pegs.instanceMatrix.needsUpdate = true;
      draw();
      // 字型分很多小檔，名單裡的字到了再畫一次
      return loadCanvasFont("900 60px", list.join("") + "…").then(draw, () => false);
    },
    /** deg 是順時針轉了幾度；指針被最近的小柱往右推，過了就彈回來 */
    turn(deg, dt) {
      wheel.rotation.z = -deg * DEG;
      const want = pegs.count ? flickAt(deg, count) : 0;
      flick += (want - flick) * (1 - Math.exp(-dt * 40)); pivot.rotation.z = flick;
    },
  };
}

// ---------- 玻璃罩裡的扭蛋：碰撞在 lib/draw/balls.ts，這裡只把每一顆擺上去 ----------
function buildBalls(machine) {
  const { IT, IB } = machine.capsules(MAX_BALLS), { GR, CY, r, cols } = machine, tint = new THREE.Color(), balls = createBalls({ GR, CY, r, colors: cols.length, seed: pageSeed() });
  let version = 0;
  return Object.assign(balls, {
    exports: () => {
      balls.setCount(1); balls.move(1 / 60, 0);
      const { lidMats, lidIn, lidLip, one, lid, lidM, lidInM, lidLipM, paper } = machine;
      lid.name = "lid"; lidM.name = "lidOut"; lidInM.name = "lidIn"; lidLipM.name = "lidLip"; paper.material.map = blank();
      machine.root.traverse((o) => { if (o.material?.type === "ShaderMaterial" && !o.material.uniforms.uTop) o.material.name = "rim"; });
      return {
        dyn: [{ o: machine.crank, role: "crank", merge: true }, { o: one, role: "capsule", merge: true }, { o: paper, role: "paper" }, { o: machine.shineG, role: "shine" }, { o: IT, role: "ballTop" }, { o: IB, role: "ballBottom" }],
        mats: Object.fromEntries([["lidOut", lidMats], ["lidIn", lidIn], ["lidLip", lidLip]].flatMap(([name, list]) => list.map((m, i) => [`${name}${i}`, m]))),
        extra: { gacha: { GR, CY, r, PW: machine.PW, PH: machine.PH, end: machine.END.toArray(), colors: cols.map((c) => new THREE.Color(c).toArray()) } },
      };
    },
    /** 回傳還有沒有在動 */
    move(dt, stir) {
      const moving = balls.step(dt, stir);
      if (version !== balls.version) { version = balls.version; balls.balls.forEach((b, i) => IT.setColorAt(i, tint.set(cols[b.color]))); if (IT.instanceColor) IT.instanceColor.needsUpdate = true; }
      if (!moving) return false;
      balls.write(IT.instanceMatrix.array); IB.instanceMatrix.array.set(IT.instanceMatrix.array);
      IT.count = IB.count = balls.balls.length; IT.instanceMatrix.needsUpdate = IB.instanceMatrix.needsUpdate = true;
      return true;
    },
  });
}

const dirOf = (az, el, o = new V3()) => o.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
const EDGES = /** @type {const} */ (["top", "right", "bottom", "left"]);

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ reducedMotion: boolean, onLost: () => void, onLand: (player: number) => void }} options
 */
export function createDrawEngine(canvas, { reducedMotion: still, onLost, onLand }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(DRAW_SKY);
  const cam = new THREE.PerspectiveCamera(FOV, 1, 2, 600);
  // 方向光只拿來投影子，明暗由三色平塗決定
  const sun = new THREE.DirectionalLight("#ffffff", 1); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  // 效能好的裝置照 DPR；記憶體小或跑不動才降畫布像素與陰影（lib/three-quality.ts）
  const quality = createQuality(renderer, { cap: 1.75, lights: [sun], scene });
  const light = (shot) => { const { position, target, camera } = sunOf(shot); sun.position.set(...position); sun.target.position.set(...target); Object.assign(sun.shadow.camera, camera, { near: 1, far: 140 }); sun.shadow.camera.updateProjectionMatrix(); };
  light("island");

  let dirty = true, dead = false;
  const toon = createToon(); toon.sideRight.value.set(0.92, 0, -0.39);
  const K = kit(toon), isle = new THREE.Group(); scene.add(isle);
  K.base(isle, 72, 42, "#b4574e", "#d57f6f", "#7b332f");
  K.mesh(K.slab(64, 34.5, 0.3, 6), K.m("#ece5d3", { top: "#f8f1e0" }), isle, 0, 0, 1.6);
  const redraw = () => { dirty = true; };
  const spot = ({ x, z, turn, size }) => { const g = new THREE.Group(); g.position.set(x, 0.3, z); g.rotation.y = turn; g.scale.setScalar(size); isle.add(g); return g; };
  const machine = gachaMachine(K, spot(SPOTS.gacha), 0, 0), wheel = buildWheel(K, spot(SPOTS.wheel));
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
  const eye = new V3(), tags = /** @type {Map<string, HTMLElement>} */ (new Map());

  const goal = (t) => goalOf(shot, t, still, { width, height, free }, play ? ladder.frame : null);
  function fly(ms) { from = pose; flyAt = performance.now(); flyMs = still || !pose ? 0 : ms; dirty = true; }

  function placeTags() {
    const p = new V3();
    for (const [key, el] of tags) {
      p.set(...tagAt(/** @type {import("./types").ToolKey} */ (key), { width, height })).project(cam);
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

  function render(now, dt) {
    const t = now / 1000, size = { width, height, free }; let busy = dirty; dirty = false;
    // 轉盤：一推就走，尾段拖很長
    if (now < spin.at + spin.ms || angle !== spin.to) { angle = spinAt(spin, now); busy = true; }
    wheel.turn(angle, dt);
    // 扭蛋機
    if (draw.phase !== "ready") {
      const ms = now - draw.at, s = drawTime(draw.phase, ms, still); machine.pose(s, 0, cam.position); busy = true;
      machine.wobble(draw.phase === "waiting" && !still ? wobbleAt(ms) : 0);
      if (leaving && s > 0.45) { balls.remove(leaving); leaving = null; }
    } else if (gone) {
      const g = still ? 1 : clamp((now - gone) / 350); machine.pose(3.2, smooth(g), cam.position); busy = true;
      if (g === 1) { gone = 0; machine.hide(); }
    }
    if (!leaving) balls.setCount(want.count);
    if (balls.move(Math.max(dt, 0.004), draw.phase === "rolling" && !still ? stirAt(now - draw.at) : 0)) busy = true;
    if (dice.step(now)) busy = true;
    // 彈珠台：設定時一顆一顆示範，開始後照遊戲走
    if (shot === "ladder:setup" && !still) { ladder.demo(players, now); busy = true; }
    else if (shot === "ladder:play" && play) {
      if (busy || rolling) { const r = ladder.play(play, Math.max(80, openWidth(size)) / Math.max(80, openHeight(size)), now, still); rolling = r.busy; busy = true; r.landed.forEach(onLand); }
    }
    else if (busy) ladder.demo(players);
    // 攤子擋在彈珠台前面，看彈珠台時先收掉
    const away = shot.startsWith("ladder") ? 1 : 0;
    if (hid !== away) { hid = still ? away : clamp(hid + Math.sign(away - hid) * dt * 2.5); stall.visible = hid < 1; stall.scale.setScalar(SPOTS.ichiban.size * Math.max(0.001, 1 - smooth(hid))); busy = true; }
    // 鏡頭
    const to = goal(t), f = flyMs ? clamp((now - flyAt) / flyMs) : 1;
    if (f < 1 || (sways(shot) && !still)) busy = true;
    pose = f < 1 && from ? blend(from, to, smooth(f)) : to;
    // 拿下來的籤跟著鏡頭走，鏡頭定好才擺
    eye.set(...pose.f); dirOf(pose.az, pose.el, cam.position).multiplyScalar(pose.d).add(eye); cam.lookAt(eye);
    if (board.step(now, cam, pose.d, (ticketWidth(size) / height) * 2 * HALF_FOV, still)) busy = true;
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

  // 開發模式：給自己的引擎匯出場景（scripts/launcher/export-unit.mjs draw）。每一台自己說要匯出什麼（各檔的 exports）
  if (process.env.NODE_ENV !== "production") {
    /** @type {{ dyn?: any[], skip?: any[], mats?: Record<string, any>, extra?: Record<string, any> }[] | undefined} */
    let list;
    const parts = () => (list ??= [wheel, balls, dice, ladder, board].map((one) => one.exports()));
    const exportable = {
      scene, sun, cam,
      draw() { parts(); stall.visible = true; },
      get dyn() { return [...parts().flatMap((p) => p.dyn ?? []), { o: stall, role: "stall", merge: true }]; },
      get skip() { return parts().flatMap((p) => p.skip ?? []); },
      get mats() { return Object.assign({}, ...parts().map((p) => p.mats)); },
      extra: () => Object.assign({}, ...parts().map((p) => p.extra)),
    };
    Object.assign(window, { __draw: { exportable } });
  }

  const ray = new THREE.Raycaster();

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
      const next = shotOf(view, started, draw.phase);
      if (next === shot) return;
      if (view === "dice") void dice.load();
      const ms = flightOf(shot, next); light(next); shot = next; fly(ms);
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
      if (first) { balls.setCount(want.count, true); for (let i = 0; i < 240; i++) balls.move(1 / 60, 0); }
      if (phase === draw.phase) return;
      if (phase === "ready") { gone = draw.phase === "revealed" ? performance.now() : 0; leaving = null; if (!gone) machine.hide(); }
      if (phase === "rolling") {
        gone = 0; leaving = balls.lowest(); machine.setLid(leaving?.color ?? 0);
        const { map } = machine.paper.material, write = () => { paintPaper(map.image.getContext("2d"), label, CANVAS_FAMILY); map.needsUpdate = true; dirty = true; };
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
      return pickMachine(ray.ray.origin.toArray(), ray.ray.direction.toArray());
    },
    dispose() {
      quality.dispose();
      dead = true; cancelAnimationFrame(raf); canvas.removeEventListener("webglcontextlost", lost);
      scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { m.map?.dispose(); m.dispose(); } });
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
