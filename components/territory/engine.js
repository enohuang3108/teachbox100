// 領地戰的 3D 場景：一座浮島，島頂是一格格的土地，藍隊城塔在左上角外、紅隊在右下角外。
// 只播放邏輯已經決定的事：setBoard 給每格是誰的、這一題哪些格換手（照先後），格子一格接一格彈起來換色。
import * as THREE from "three";
import { createToon } from "@/components/cannon/toon";
import { clamp, kit, mix } from "@/components/home/islands/models";

const V3 = THREE.Vector3, DEG = Math.PI / 180, FOV = 24, HALF_FOV = Math.tan((FOV / 2) * DEG);
/** 一格多寬、格子之間的縫、棋盤外留多少草地 */
const CELL = 2.4, GAP = 0.22, MARGIN = 4.2;
/** 暈開時一格接一格的間隔，跟平面棋盤一樣 */
const STAGGER_MS = 90, POP_MS = 460;
const TOUR_DEG = 5;
const TEAM = {
  left: { main: "#3f78c9", light: "#5d93dd", dark: "#2d5a9e", roof: "#2d5a9e" },
  right: { main: "#e2583a", light: "#f07a52", dark: "#b8432b", roof: "#b8432b" },
};
const EDGES = /** @type {const} */ (["top", "right", "bottom", "left"]);

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ reducedMotion: boolean, onLost: () => void }} options
 */
export function createTerritoryEngine(canvas, { reducedMotion: still, onLost }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 2, 800);
  // 方向光只拿來投影子，明暗由三色平塗決定
  const sun = new THREE.DirectionalLight("#ffffff", 1); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  const toon = createToon(); toon.sideRight.value.set(0.92, 0, -0.39);
  const K = kit(toon);
  const tileMat = {
    none: K.m("#e8dcbb", { top: "#f4ead0", right: "#cdbd96" }),
    left: K.m(TEAM.left.main, { top: TEAM.left.light, right: TEAM.left.dark }),
    right: K.m(TEAM.right.main, { top: TEAM.right.light, right: TEAM.right.dark }),
  };
  const clothMat = { none: K.m("#b9b4c8", { top: "#d6d2e2", right: "#9893ab" }), left: tileMat.left, right: tileMat.right };

  let world = null, layoutKey = "", view = "tour", width = 0, height = 0;
  let free = { top: 0, right: 0, bottom: 0, left: 0 }, pose = null, tourAz = -24;
  /** 正在播的動作：{ at, ms, run(k) } */
  let acts = [];

  const cellAt = (i, cols, rows) => new V3(((i % cols) - (cols - 1) / 2) * CELL, 0, (Math.floor(i / cols) - (rows - 1) / 2) * CELL);

  function clear() {
    if (!world) return;
    scene.remove(world.root);
    world.root.traverse((o) => o.geometry?.dispose());
    world = null;
  }

  /** 城塔：圓柱塔身、隊色尖頂與小旗 */
  function tower(g, team, x, z, turn) {
    const t = new THREE.Group(); t.position.set(x, 0, z); t.rotation.y = turn; g.add(t);
    const stone = K.m("#efe6d2", { top: "#fbf5e8", right: "#d4c7aa" });
    K.mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.5, 24), stone, t, 0, 0.25, 0);
    K.mesh(new THREE.CylinderGeometry(0.9, 1, 3, 24), stone, t, 0, 1.9, 0);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; K.mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), stone, t, Math.cos(a) * 0.95, 3.55, Math.sin(a) * 0.95); }
    K.mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.2, 24), stone, t, 0, 3.4, 0);
    K.mesh(new THREE.ConeGeometry(0.95, 1.8, 24), K.m(team.main, { top: team.light, right: team.dark }), t, 0, 4.55, 0);
    // 門與窗
    K.mesh(new THREE.BoxGeometry(0.6, 0.9, 0.1), K.m("#4a3028"), t, 0, 0.85, 0.96);
    K.mesh(new THREE.BoxGeometry(0.3, 0.42, 0.1), K.m("#4a3028"), t, 0, 2.4, 0.9);
    K.cyl(0.04, 0.04, 1.2, "#3b4560", t, 0, 6, 0, 6);
    const flag = K.mesh(new THREE.BoxGeometry(0.7, 0.42, 0.04), K.m(team.main, { top: team.light, right: team.dark }), t, 0.36, 6.35, 0);
    return flag;
  }

  /** 插在格子上的旗：旗面另外回傳，換手時降下、換色、再升起 */
  function flagpole(g, p) {
    const pole = new THREE.Group(); pole.position.copy(p); g.add(pole);
    K.cyl(0.18, 0.24, 0.18, "#3b4560", pole, 0, 0.45, 0, 12);
    K.cyl(0.05, 0.05, 2.6, "#3b4560", pole, 0, 1.75, 0, 8);
    K.mesh(new THREE.SphereGeometry(0.1, 10, 8), K.m("#f2c14e"), pole, 0, 3.08, 0);
    const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(1.1, -0.36); shape.lineTo(0, -0.72); shape.closePath();
    const cloth = K.mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }), clothMat.none, pole, 0.04, 3, 0);
    return { pole, cloth };
  }

  /** 照行列重蓋整座島；行列一樣就不重蓋 */
  function build(cols, rows) {
    const key = `${cols}x${rows}`;
    if (key === layoutKey && world) return;
    clear(); layoutKey = key; acts = [];
    const root = new THREE.Group(); scene.add(root);
    const W = cols * CELL, D = rows * CELL;
    K.base(root, W + MARGIN * 2, D + MARGIN * 2, "#a66a4a", "#c58a5f", "#74452f", "#5fae8c", "#80cba7");
    // 棋盤底下一整片深一點的土，格子之間的縫看起來是溝
    K.mesh(K.slab(W + 0.5, D + 0.5, 0.12, 0.6), K.m("#b48a62", { top: "#c49a70" }), root, 0, 0, 0).castShadow = false;
    const tiles = [];
    for (let i = 0; i < cols * rows; i++) {
      const p = cellAt(i, cols, rows);
      const tile = K.mesh(K.slab(CELL - GAP, CELL - GAP, 0.34, 0.42), tileMat.none, root, p.x, 0.12, p.z);
      tile.owner = null; tile.home = p;
      tiles.push(tile);
    }
    // 兩隊的城塔站在出發角外側的草地上
    const towers = [
      tower(root, TEAM.left, -W / 2 - MARGIN * 0.5, -D / 2 - MARGIN * 0.45, 0.6),
      tower(root, TEAM.right, W / 2 + MARGIN * 0.5, D / 2 + MARGIN * 0.45, -0.5),
    ];
    // 草地邊緣撒樹石，不擋格子
    let seed = cols * 31 + rows * 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ring = [];
    for (let x = -W / 2 - 1; x <= W / 2 + 1; x += 2.6) ring.push([x, -D / 2 - MARGIN * 0.62], [x, D / 2 + MARGIN * 0.62]);
    for (let z = -D / 2 + 1; z <= D / 2 - 1; z += 2.6) ring.push([-W / 2 - MARGIN * 0.62, z], [W / 2 + MARGIN * 0.62, z]);
    for (const [x, z] of ring) {
      if (Math.hypot(x + W / 2 + MARGIN * 0.5, z + D / 2 + MARGIN * 0.45) < 3 || Math.hypot(x - W / 2 - MARGIN * 0.5, z - D / 2 - MARGIN * 0.45) < 3) continue;
      const pick = rnd(), jx = (rnd() - 0.5) * 0.8, jz = (rnd() - 0.5) * 0.8;
      if (pick < 0.42) K.round(root, x + jx, z + jz, 0.55 + rnd() * 0.25);
      else if (pick < 0.7) K.pine(root, x + jx, z + jz, 0.55 + rnd() * 0.2);
      else if (pick < 0.85) K.rock(root, x + jx, z + jz, 0.35 + rnd() * 0.25);
    }
    const flags = [];
    const moving = [...tiles, ...towers];
    K.bake(root, moving);
    world = { root, cols, rows, W, D, tiles, towers, flags };
    const half = Math.max(W, D) / 2 + MARGIN + 3;
    sun.target.position.set(0, 0, 0); sun.position.set(-18, 40, 26);
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 160 }); sun.shadow.camera.updateProjectionMatrix();
  }

  /** 旗子的位置跟著棋盤（flagsOf），重蓋棋盤時一起換 */
  function plantFlags(at) {
    for (const f of world.flags) { world.root.remove(f.pole); f.pole.traverse((o) => o.geometry?.dispose()); }
    world.flags = at.map((i) => ({ i, owner: null, ...flagpole(world.root, world.tiles[i].home) }));
  }

  function play(ms, run, delay = 0) {
    if (still) { run(1); return; }
    acts.push({ at: performance.now() + delay, ms, run });
  }

  // ---------- 鏡頭 ----------
  const dirOf = (az, el, o = new V3()) => o.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  function goal(t, dt) {
    const fw = Math.max(80, width - free.left - free.right), fh = Math.max(80, height - free.top - free.bottom);
    const ox = (free.right - free.left) / 2 / width, oy = (free.bottom - free.top) / 2 / height;
    const fit = (w, h) => Math.max((h * height) / fh, (w * height) / fw) / 2 / HALF_FOV;
    const W = world.W + MARGIN * 2, D = world.D + MARGIN * 2;
    if (view === "tour") {
      // 繞著島等速轉，遠近與高度慢慢變；減少動態時停在斜前方的全景
      if (!still) tourAz += dt * TOUR_DEG;
      const az = tourAz * DEG, el = (still ? 40 : 36 + 8 * Math.sin(t * 0.11)) * DEG;
      const sx = Math.abs(Math.cos(az)), sz = Math.abs(Math.sin(az));
      const near = still ? 1 : 0.74 + 0.26 * (0.5 + 0.5 * Math.sin(t * 0.13));
      return { f: new V3(0, 0.6, 0), az, el, d: fit((sx * W + sz * D) * near, ((sz * W + sx * D) * Math.sin(el) + 6) * near), ox, oy };
    }
    // 遊戲中：從正前方斜上看整個棋盤，格子要鋪滿題目框以外的地方
    const el = 54 * DEG;
    return { f: new V3(0, 0, 0.4), az: (still ? 0 : Math.sin(t * 0.2) * 1.5) * DEG, el, d: fit(world.W + 1.2, world.D * Math.sin(el) + 2.4), ox, oy };
  }

  function aim(t, dt) {
    const to = goal(t, dt);
    const k = 1 - Math.exp(-dt * (view === "tour" ? 6 : 2.4));
    pose = !pose || still ? to : { f: pose.f.lerp(to.f, k), az: mix(pose.az, to.az, k), el: mix(pose.el, to.el, k), d: Math.exp(mix(Math.log(pose.d), Math.log(to.d), k)), ox: mix(pose.ox, to.ox, k), oy: mix(pose.oy, to.oy, k) };
    dirOf(pose.az, pose.el, cam.position).multiplyScalar(pose.d).add(pose.f); cam.lookAt(pose.f);
    cam.aspect = width / height; cam.setViewOffset(width, height, pose.ox * width, pose.oy * height, width, height); cam.updateMatrixWorld();
  }

  function render(now, dt) {
    if (!world) return;
    const t = now / 1000;
    if (!still) world.flags.forEach((f, i) => { f.cloth.rotation.y = 0.12 * Math.sin(t * 3 + i * 2); });
    acts = acts.filter((a) => {
      if (now < a.at) return true;
      const k = clamp((now - a.at) / a.ms); a.run(k); return k < 1;
    });
    aim(t, dt);
    renderer.render(scene, cam);
  }

  let last = performance.now(), raf = 0, dead = false;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    if (width > 1 && height > 1) render(now, dt);
  }
  raf = requestAnimationFrame(frame);
  const lost = (e) => { e.preventDefault(); if (!dead) onLost(); };
  canvas.addEventListener("webglcontextlost", lost);

  return {
    /** insets 是畫布四邊被頂列、設定卡蓋住多少 */
    resize(w, h, insets) {
      const sized = w !== width || h !== height;
      width = w; height = h; if (EDGES.some((e) => insets[e] !== free[e])) free = { ...insets };
      if (w < 2 || h < 2) return;
      if (sized) { renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75)); renderer.setSize(w, h, false); render(performance.now(), 0); }
    },
    show(next) { view = next; },
    /**
     * cells 是每格是誰的；changed 是這一題換手的格子（照暈開的先後）。
     * 不在 changed 裡又跟畫面不同的（重開、換棋盤）直接換，不播。
     */
    setBoard({ cols, rows, cells, changed, flags }) {
      const fresh = `${cols}x${rows}` !== layoutKey || !world;
      build(cols, rows);
      if (fresh || world.flags.map((f) => f.i).join() !== flags.join()) plantFlags(flags);
      cells.forEach((owner, i) => {
        const tile = world.tiles[i];
        if (tile.owner === owner) return;
        const order = changed.indexOf(i);
        const swap = () => { tile.material = tileMat[owner ?? "none"]; tile.owner = owner; };
        if (order < 0 || fresh) { swap(); tile.position.y = 0.12; tile.scale.setScalar(1); return; }
        tile.owner = owner;
        // 彈起來、在最高點換色、落回去比原本高一點點，占下來的地看得出一塊一塊
        play(POP_MS, (k) => {
          tile.position.y = 0.12 + Math.sin(k * Math.PI) * 0.9;
          const s = 1 + Math.sin(k * Math.PI) * 0.08; tile.scale.set(s, 1, s);
          if (k >= 0.4 && tile.material !== tileMat[owner ?? "none"]) tile.material = tileMat[owner ?? "none"];
          if (k === 1) { tile.position.y = 0.12; tile.scale.setScalar(1); }
        }, order * STAGGER_MS);
      });
      for (const f of world.flags) {
        const owner = cells[f.i];
        if (f.owner === owner) continue;
        const order = Math.max(0, changed.indexOf(f.i)), was = f.owner; f.owner = owner;
        if (fresh || was === undefined) { f.cloth.material = clothMat[owner ?? "none"]; continue; }
        // 舊旗沿著旗桿降下、換色再升上去
        play(900, (k) => {
          f.cloth.position.y = 3 - Math.sin(Math.min(1, k * 2) * Math.PI / 2) * 2.1 * (k < 0.5 ? 1 : 2 - k * 2);
          if (k >= 0.5) f.cloth.material = clothMat[owner ?? "none"];
          if (k === 1) f.cloth.position.y = 3;
        }, order * STAGGER_MS);
      }
    },
    dispose() {
      dead = true; cancelAnimationFrame(raf); canvas.removeEventListener("webglcontextlost", lost);
      clear();
      // 不強制收掉 context：開發模式掛兩次會拿同一張畫布再建一次
      renderer.dispose();
    },
  };
}

