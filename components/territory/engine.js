// 領地戰的 3D 場景：一座浮島，島頂是一格格的土地，藍隊城塔在左上角外、紅隊在右下角外。
// 只播放邏輯已經決定的事：setBoard 給每格是誰的、這一題哪些格換手（照先後），格子一格接一格彈起來換色。
import * as THREE from "three";
import { createQuality } from "@/lib/three-quality";
import { createToon } from "@/components/cannon/toon";
import { clamp, kit, mix, smooth } from "@/components/home/islands/models";
import { createFinale } from "./finale";

const V3 = THREE.Vector3, DEG = Math.PI / 180, FOV = 24, HALF_FOV = Math.tan((FOV / 2) * DEG);
/** 一格多寬、格子之間的縫、棋盤外留多少草地 */
const CELL = 2.4, GAP = 0.22, MARGIN = 4.2;
/** 島底在四周各多留一格草地，給外圍的樹石 */
const ISLAND_MARGIN = MARGIN + CELL;
/** 土地一塊接一塊翻面的間隔、翻一塊多久；TILE_Y 是土地中心的高度，繞著中心翻 */
const STAGGER_MS = 150, FLIP_MS = 640, TILE_H = 0.34, TILE_Y = 0.12 + TILE_H / 2;
/** 遊戲中最下面一列可以被題目框蓋住多少（一格的幾成），棋盤才放得大 */
const CROP = 0.35;
/** 遊戲中從正上方看，棋盤不傾斜。差 0.1 度是為了讓鏡頭還分得出哪邊是上 */
const STRAIGHT = 89.9 * DEG;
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
  // 效能好的裝置照 DPR；記憶體小或跑不動才降畫布像素與陰影（lib/three-quality.ts）
  const quality = createQuality(renderer, { cap: 1.75, lights: [sun], scene });
  const toon = createToon(); toon.sideRight.value.set(0.92, 0, -0.39);
  const K = kit(toon);
  const tileMat = {
    none: K.m("#e8dcbb", { top: "#f4ead0", right: "#cdbd96" }),
    left: K.m(TEAM.left.main, { top: TEAM.left.light, right: TEAM.left.dark }),
    right: K.m(TEAM.right.main, { top: TEAM.right.light, right: TEAM.right.dark }),
  };

  let world = null, layoutKey = "", view = "tour", width = 0, height = 0;
  let free = { top: 0, right: 0, bottom: 0, left: 0 }, pose = null, tourAz = -24, swung = 0, cut = 0;
  /** 決勝的演出。排好還沒開始時是 cue：等這一手的 setBoard 進來才知道是哪塊土地 */
  let finale = null, cue = null;
  /** 正在播的動作：{ at, ms, run(k) } */
  let acts = [];

  const cellAt = (i, cols, rows) => new V3(((i % cols) - (cols - 1) / 2) * CELL, 0, (Math.floor(i / cols) - (rows - 1) / 2) * CELL);

  function clear() {
    if (!world) return;
    finale?.dispose(); finale = null; cue = null;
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
    K.mesh(new THREE.BoxGeometry(0.7, 0.42, 0.04), K.m(team.main, { top: team.light, right: team.dark }), t, 0.36, 6.35, 0);
    return t;
  }

  /** 照行列重蓋整座島；行列一樣就不重蓋 */
  function build(cols, rows) {
    const key = `${cols}x${rows}`;
    if (key === layoutKey && world) return;
    clear(); layoutKey = key; acts = [];
    const root = new THREE.Group(); scene.add(root);
    const W = cols * CELL, D = rows * CELL;
    K.base(root, W + ISLAND_MARGIN * 2, D + ISLAND_MARGIN * 2, "#a66a4a", "#c58a5f", "#74452f", "#5fae8c", "#80cba7");
    // 棋盤底下一整片深一點的土，格子之間的縫看起來是溝
    K.mesh(K.slab(W + 0.5, D + 0.5, 0.12, 0.6), K.m("#b48a62", { top: "#c49a70" }), root, 0, 0, 0).castShadow = false;
    const tiles = [];
    for (let i = 0; i < cols * rows; i++) {
      const p = cellAt(i, cols, rows);
      const tile = K.mesh(K.slab(CELL - GAP, CELL - GAP, TILE_H, 0.42).translate(0, -TILE_H / 2, 0), tileMat.none, root, p.x, TILE_Y, p.z);
      tile.owner = null; tile.home = p;
      tiles.push(tile);
    }
    // 兩隊的城塔站在出發那格的外側；從正上方看時上下都被切掉，所以放在左右
    const tx = W / 2 + MARGIN * 0.55, tz = D / 2 - CELL / 2;
    const towers = [tower(root, TEAM.left, -tx, -tz, 0.6), tower(root, TEAM.right, tx, tz, -0.5)];
    // 沿棋盤四邊交錯放在草地內側、中段與外緣，角落也有景物
    let seed = cols * 31 + rows * 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ring = [];
    const spacing = 2.6, corner = MARGIN / 2;
    const depths = [MARGIN * 0.55, MARGIN * 0.87, ISLAND_MARGIN - 1.55];
    const depth = (index) => depths[index % depths.length];
    for (let x = -W / 2 - corner, i = 0; x <= W / 2 + corner; x += spacing, i++) {
      ring.push([x, -D / 2 - depth(i)], [x, D / 2 + depth(i + 1)]);
    }
    for (let z = -D / 2 + 1, i = 0; z <= D / 2 - 1; z += spacing, i++) {
      ring.push([-W / 2 - depth(i + 2), z], [W / 2 + depth(i), z]);
    }
    for (const [x, z] of ring) {
      if (Math.hypot(x + tx, z + tz) < 2.6 || Math.hypot(x - tx, z - tz) < 2.6) continue;
      const pick = rnd(), jx = (rnd() - 0.5) * 0.8, jz = (rnd() - 0.5) * 0.8;
      if (pick < 0.42) K.round(root, x + jx, z + jz, 0.55 + rnd() * 0.25);
      else if (pick < 0.7) K.pine(root, x + jx, z + jz, 0.55 + rnd() * 0.2);
      else if (pick < 0.85) K.rock(root, x + jx, z + jz, 0.35 + rnd() * 0.25);
    }
    const moving = [...tiles, ...towers];
    K.bake(root, moving);
    world = { root, cols, rows, W, D, tiles, towers };
    const half = Math.max(W, D) / 2 + ISLAND_MARGIN + 3;
    sun.target.position.set(0, 0, 0); sun.position.set(-18, 40, 26);
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 160 }); sun.shadow.camera.updateProjectionMatrix();
  }

  function play(ms, run, delay = 0) {
    if (still) { run(1); return; }
    acts.push({ at: performance.now() + delay, ms, run });
  }

  /** 翻面：跳起來、朝推進的方向轉半圈，側面朝上那一刻換成新主人的顏色 */
  function flip(tile, owner, delay) {
    const turn = owner === "right" ? 1 : -1;
    play(FLIP_MS, (k) => {
      const e = smooth(k);
      tile.position.y = TILE_Y + Math.sin(k * Math.PI) * 1.9;
      tile.rotation.z = turn * Math.PI * (e < 0.5 ? e : e - 1);
      if (e >= 0.5) tile.material = tileMat[owner ?? "none"];
      if (k === 1) { tile.position.y = TILE_Y; tile.rotation.z = 0; }
    }, delay);
  }

  /** 土地全部平放、換成現在主人的顏色 */
  const dye = (tile) => { tile.material = tileMat[tile.owner ?? "none"]; };
  function settle() {
    acts = [];
    for (const tile of world.tiles) { dye(tile); tile.position.y = TILE_Y; tile.rotation.set(0, 0, 0); }
  }
  function stopFinale() {
    cue = null;
    if (finale) { finale.dispose(); finale = null; settle(); }
  }
  /** 這一手最後換手的那塊；題目出完才分勝負就用贏家離棋盤中央最近的一塊 */
  function startFinale() {
    const { winner, changed, ...calls } = cue, { tiles, towers, root, W, D } = world;
    cue = null;
    const mine = tiles.flatMap((o, i) => (o.owner === winner ? [i] : [])).sort((a, b) => tiles[a].home.length() - tiles[b].home.length());
    finale = createFinale({ root, tiles, towers, target: changed.at(-1) ?? mine[0], rest: TILE_Y, span: Math.max(W, D * 1.5) + 7, dye, color: TEAM[winner], ...calls });
  }

  // ---------- 鏡頭 ----------
  const dirOf = (az, el, o = new V3()) => o.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  function goal(t, dt) {
    const fw = Math.max(80, width - free.left - free.right), fh = Math.max(80, height - free.top - free.bottom);
    const ox = (free.right - free.left) / 2 / width, oy = (free.bottom - free.top) / 2 / height;
    const fit = (w, h) => Math.max((h * height) / fh, (w * height) / fw) / 2 / HALF_FOV;
    if (view === "tour") {
      const W = world.W + ISLAND_MARGIN * 2, D = world.D + ISLAND_MARGIN * 2;
      // 繞著島等速轉，遠近與高度慢慢變；減少動態時停在斜前方的全景
      if (!still) tourAz += dt * TOUR_DEG;
      const az = tourAz * DEG, el = (still ? 40 : 36 + 8 * Math.sin(t * 0.11)) * DEG;
      const sx = Math.abs(Math.cos(az)), sz = Math.abs(Math.sin(az));
      const near = still ? 1 : 0.74 + 0.26 * (0.5 + 0.5 * Math.sin(t * 0.13));
      return { f: new V3(0, 0.6, 0), az, el, d: fit((sx * W + sz * D) * near, ((sz * W + sx * D) * Math.sin(el) + 6) * near), ox, oy };
    }
    // 遊戲中：正上方往下看。高度不夠時靠近一點，最下面一列讓題目框蓋掉一小段，上緣貼齊
    const tall = world.D + 0.8, d = fit(world.W + 0.8, tall - CROP * CELL - 0.4), seen = (2 * HALF_FOV * d * fh) / height;
    return { f: new V3(0, 0, Math.min(0, (seen - tall) / 2)), az: 0, el: STRAIGHT, d, ox, oy };
  }

  function aim(t, dt) {
    // 決勝時整個畫面都給演出，鏡頭不讓圓鈕；直拿的螢幕退遠一點才框得進來
    const shot = finale?.pose(Math.max(1, (1.5 * height) / width)), to = shot ? { ox: 0, oy: 0, ...shot } : goal(t, dt);
    // 角度取最近的那一圈，鏡頭才不會多繞
    if (pose) to.az += Math.round((pose.az - to.az) / (Math.PI * 2)) * Math.PI * 2;
    const jump = shot?.cut && shot.cut !== cut; cut = shot?.cut ?? 0;
    const k = jump ? 1 : 1 - Math.exp(-dt * (shot ? shot.rate : view === "tour" ? 6 : 2.4));
    swung = mix(swung, shot?.roll ?? 0, k);
    pose = !pose || still ? to : { f: pose.f.lerp(to.f, k), az: mix(pose.az, to.az, k), el: mix(pose.el, to.el, k), d: Math.exp(mix(Math.log(pose.d), Math.log(to.d), k)), ox: mix(pose.ox, to.ox, k), oy: mix(pose.oy, to.oy, k) };
    dirOf(pose.az, pose.el, cam.position).multiplyScalar(pose.d).add(pose.f);
    if (finale?.shake > 0.002) { const s = finale.shake * pose.d * 0.014; cam.position.add(new V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(s)); }
    cam.lookAt(pose.f); if (Math.abs(swung) > 1e-4) cam.rotateZ(swung);
    cam.aspect = width / height; cam.setViewOffset(width, height, pose.ox * width, pose.oy * height, width, height); cam.updateMatrixWorld();
  }

  function render(now, dt) {
    if (!world) return;
    const t = now / 1000;
    if (cue) startFinale();
    finale?.tick(dt, cam);
    if (!world) return;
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
    quality.frame(now);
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
      if (sized) { quality.size(w, h); render(performance.now(), 0); }
    },
    show(next) { view = next; },
    /**
     * cells 是每格是誰的；changed 是這一題換手的格子（照暈開的先後）。
     * 不在 changed 裡又跟畫面不同的（重開、換棋盤）直接換，不播。
     */
    setBoard({ cols, rows, cells, changed }) {
      const fresh = `${cols}x${rows}` !== layoutKey || !world;
      build(cols, rows);
      cells.forEach((owner, i) => {
        const tile = world.tiles[i];
        if (tile.owner === owner) return;
        const order = changed.indexOf(i);
        tile.owner = owner;
        if (order < 0 || fresh) { tile.material = tileMat[owner ?? "none"]; tile.position.y = TILE_Y; tile.rotation.z = 0; return; }
        // 決勝的這一手由演出換色
        if (cue) cue.changed = changed;
        else flip(tile, owner, order * STAGGER_MS);
      });
    },
    /**
     * 決勝：一塊土地從天上砸在最後那一格，其他土地彈起來翻一圈。在 setBoard 之前叫，這一手換手的土地留給演出換色。
     * 給 null 就收掉，回到正上方的鏡頭。
     */
    finale(winner, calls) {
      stopFinale();
      if (!winner || !world || still) return;
      settle();
      cue = { winner, changed: [], ...calls };
    },
    dispose() {
      quality.dispose();
      dead = true; cancelAnimationFrame(raf); canvas.removeEventListener("webglcontextlost", lost);
      clear();
      // 不強制收掉 context：開發模式掛兩次會拿同一張畫布再建一次
      renderer.dispose();
    },
  };
}

