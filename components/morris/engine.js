// 圈叉搶答的 3D 場景：一座浮島，中間一塊木頭棋盤上排九格，紅隊的棋是一圈、藍隊是叉，像桌遊玩具平放在格子上。
// 只播放邏輯已經決定的事：setBoard 給九格是誰的、誰在下、搬棋選了哪枚、哪條線贏，
// 前後差一枚就是落子，同一隊少一枚又多一枚就是搬棋，清空就收掉。點格子由畫面上的透明按鈕負責，這裡每幀把格子投影過去。
import * as THREE from "three";
import { createQuality } from "@/lib/three-quality";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createToon } from "@/components/cannon/toon";
import { clamp, kit, mix } from "@/components/home/islands/models";

const V3 = THREE.Vector3, DEG = Math.PI / 180, FOV = 24, HALF_FOV = Math.tan((FOV / 2) * DEG);
/** 一格多寬、格子之間的縫；棋盤外框多厚；島比棋盤大多少 */
const CELL = 2.6, GAP = 0.28, RIM = 0.7, MARGIN = 5.2;
const BOARD = CELL * 3 + RIM * 2;
const TILE_Y = 0.62;
// 跟領地戰一樣從正上方看；差 0.1 度讓鏡頭分得出哪邊是上
const STRAIGHT = 89.9 * DEG;
const TOUR_DEG = 5;
const TEAM = {
  red: { main: "#e2583a", light: "#f07a52", dark: "#b8432b" },
  blue: { main: "#3f78c9", light: "#5d93dd", dark: "#2d5a9e" },
};
const EDGES = /** @type {const} */ (["top", "right", "bottom", "left"]);

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ reducedMotion: boolean, onLost: () => void }} options
 */
export function createMorrisEngine(canvas, { reducedMotion: still, onLost }) {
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
    plain: K.m("#f6ecd2", { top: "#fff7e4", right: "#dccba4" }),
    win: K.m("#f2c14e", { top: "#ffd970", right: "#d39c2c" }),
  };
  const pieceMat = {
    red: K.m(TEAM.red.main, { top: TEAM.red.light, right: TEAM.red.dark }),
    blue: K.m(TEAM.blue.main, { top: TEAM.blue.light, right: TEAM.blue.dark }),
  };
  // 可以下的空格浮出淡淡的棋；toon 材質不透明，這裡用平塗的半透明
  const ghostMat = {
    red: new THREE.MeshBasicMaterial({ color: TEAM.red.light, transparent: true, opacity: 0.38, depthWrite: false }),
    blue: new THREE.MeshBasicMaterial({ color: TEAM.blue.light, transparent: true, opacity: 0.38, depthWrite: false }),
  };
  const ringGeo = new THREE.TorusGeometry(0.72, 0.3, 14, 36).rotateX(Math.PI / 2);
  const barGeo = new RoundedBoxGeometry(2.05, 0.56, 0.56, 3, 0.2);

  /** 平放的圈或叉；g 是整枚，往上抬、跳都動它 */
  function piece(side, mat = pieceMat[side]) {
    const g = new THREE.Group();
    if (side === "red") { const o = new THREE.Mesh(ringGeo, mat); o.position.y = 0.3; o.castShadow = mat !== ghostMat.red; g.add(o); }
    else for (const a of [45, -45]) { const o = new THREE.Mesh(barGeo, mat); o.position.y = 0.28 + (a > 0 ? 0 : 0.01); o.rotation.y = a * DEG; o.castShadow = mat !== ghostMat.blue; g.add(o); }
    return g;
  }

  const cellAt = (i, o = new V3()) => o.set(((i % 3) - 1) * CELL, TILE_Y, (Math.floor(i / 3) - 1) * CELL);

  // ---------- 島：草地、木頭棋盤、兩隊的小旗、樹石 ----------
  const root = new THREE.Group(); scene.add(root);
  const W = BOARD + MARGIN * 2, D = BOARD + MARGIN * 2 - 1.4;
  K.base(root, W, D, "#a66a4a", "#c58a5f", "#74452f", "#5fae8c", "#80cba7");
  // 木頭托盤：外框深一點，內面淺一點，格子是奶油色的方塊
  K.mesh(new RoundedBoxGeometry(BOARD, 0.5, BOARD, 3, 0.22), K.m("#b9814f", { top: "#cf9762", right: "#93633b" }), root, 0, 0.18, 0);
  K.mesh(new RoundedBoxGeometry(BOARD - RIM * 0.9, 0.12, BOARD - RIM * 0.9, 2, 0.06), K.m("#8f5f37", { top: "#9f6b40" }), root, 0, 0.44, 0).castShadow = false;
  const tiles = Array.from({ length: 9 }, (_, i) => {
    const p = cellAt(i);
    const t = K.mesh(new RoundedBoxGeometry(CELL - GAP, 0.3, CELL - GAP, 3, 0.12), tileMat.plain, root, p.x, TILE_Y - 0.15, p.z);
    return t;
  });
  // 兩隊站邊：紅隊在左、藍隊在右，各插一支旗
  const banners = {};
  for (const side of /** @type {const} */ (["red", "blue"])) {
    const s = side === "red" ? -1 : 1, x = s * (BOARD / 2 + 2.3);
    const g = new THREE.Group(); g.position.set(x, 0, -1.6); root.add(g);
    K.cyl(0.24, 0.3, 0.22, "#3b4560", g, 0, 0.11, 0, 12);
    K.cyl(0.06, 0.06, 3.6, "#3b4560", g, 0, 1.9, 0, 8);
    K.mesh(new THREE.SphereGeometry(0.13, 10, 8), K.m("#f2c14e"), g, 0, 3.75, 0);
    const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(-s * 1.4, -0.45); shape.lineTo(0, -0.9); shape.closePath();
    const cloth = K.mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false }), pieceMat[side], g, 0, 3.6, 0);
    banners[side] = { g, cloth };
  }
  // 草地邊緣撒樹石，不擋棋盤
  let seed = 97; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spots = [];
  for (let x = -W / 2 + 1.4; x <= W / 2 - 1.4; x += 2.4) spots.push([x, -D / 2 + 1.3], [x, D / 2 - 1.3]);
  for (let z = -D / 2 + 3.6; z <= D / 2 - 3.6; z += 2.4) spots.push([-W / 2 + 1.3, z], [W / 2 - 1.3, z]);
  for (const [x, z] of spots) {
    if (Math.abs(x) < BOARD / 2 + 0.6 && Math.abs(z) < BOARD / 2 + 0.6) continue;
    const pick = rnd(), jx = (rnd() - 0.5) * 0.7, jz = (rnd() - 0.5) * 0.7;
    if (pick < 0.4) K.round(root, x + jx, z + jz, 0.55 + rnd() * 0.25);
    else if (pick < 0.68) K.pine(root, x + jx, z + jz, 0.55 + rnd() * 0.2);
    else if (pick < 0.84) K.rock(root, x + jx, z + jz, 0.35 + rnd() * 0.25);
  }
  K.bake(root, [...tiles, banners.red.g, banners.blue.g]);
  const half = W / 2 + 3;
  sun.target.position.set(0, 0, 0); sun.position.set(-18, 40, 26);
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 160 }); sun.shadow.camera.updateProjectionMatrix();

  // 每格一枚淡淡的圈、一枚淡淡的叉，提示時才顯示
  const ghosts = tiles.map((_, i) => {
    const p = cellAt(i);
    const pair = { red: piece("red", ghostMat.red), blue: piece("blue", ghostMat.blue) };
    for (const g of Object.values(pair)) { g.position.copy(p); g.scale.setScalar(0.86); g.visible = false; root.add(g); }
    return pair;
  });

  /** 九格上的棋：{ side, g } 或 null */
  const pieces = Array(9).fill(null);
  let shown = Array(9).fill(null);
  let hint = { moving: null, relocating: false, selectedFrom: null, winningLine: null };
  let view = "tour", width = 0, height = 0;
  let free = { top: 0, right: 0, bottom: 0, left: 0 }, pose = null, tourAz = -28;
  /** 正在播的動作：{ at, ms, run(k) } */
  let acts = [];
  /** 正在飛的棋，待機的跳動先不動它 */
  const busy = new Set();
  /** 畫面上的格子按鈕，每幀擺到投影後的位置 */
  let buttons = [];

  function play(ms, run, delay = 0) {
    if (still) { run(1); return; }
    acts.push({ at: performance.now() + delay, ms, run });
  }
  const drop = (k) => (k < 0.7 ? 1 - (k / 0.7) ** 2 : -Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.12);

  function add(i, side, delay = 0) {
    const g = piece(side); cellAt(i, g.position); root.add(g);
    const p = { side, g }; pieces[i] = p; busy.add(p);
    g.position.y = TILE_Y + 5; if (!still) g.visible = delay === 0;
    // 從上面掉下來，落地壓扁一下再彈回
    play(520, (k) => {
      g.visible = true;
      g.position.y = TILE_Y + Math.max(0, drop(k)) * 5;
      const sq = k > 0.7 ? Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.22 : 0;
      g.scale.set(1 + sq, 1 - sq, 1 + sq);
      if (k === 1) { g.position.y = TILE_Y; g.scale.setScalar(1); busy.delete(p); }
    }, delay);
  }
  function remove(i) {
    const p = pieces[i]; if (!p) return; pieces[i] = null; busy.add(p);
    play(260, (k) => {
      p.g.scale.setScalar(1 - k);
      if (k === 1) { root.remove(p.g); busy.delete(p); }
    });
  }
  function move(from, to) {
    const p = pieces[from]; pieces[from] = null; pieces[to] = p; busy.add(p);
    const a = p.g.position.clone(), b = cellAt(to);
    // 拎起來沿著弧線搬過去
    play(560, (k) => {
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      p.g.position.lerpVectors(a, b, e); p.g.position.y = mix(a.y, b.y, e) + Math.sin(k * Math.PI) * 2.2;
      p.g.rotation.y = Math.sin(k * Math.PI) * 0.4;
      if (k === 1) { p.g.position.copy(b); p.g.rotation.y = 0; busy.delete(p); }
    });
  }

  function idle(t, dt) {
    const { moving, relocating, selectedFrom, winningLine } = hint;
    pieces.forEach((p, i) => {
      if (!p || busy.has(p)) return;
      const g = p.g;
      let y = TILE_Y, spin = 0;
      if (winningLine?.includes(i)) y += Math.abs(Math.sin(t * 5 + winningLine.indexOf(i) * 0.6)) * 0.7;
      else if (relocating && p.side === moving) {
        // 搬棋：還沒選時自己的棋都在跳；選了的那枚抬起來慢慢轉
        if (selectedFrom === i) { y += 1.1 + Math.sin(t * 3) * 0.12; spin = t * 1.6; }
        else if (selectedFrom === null) y += Math.abs(Math.sin(t * 6 + i)) * 0.45;
      }
      g.position.y = still ? (selectedFrom === i ? TILE_Y + 1.1 : TILE_Y) : mix(g.position.y, y, 1 - Math.exp(-dt * 18));
      if (!still) g.rotation.y = spin;
    });
    ghosts.forEach((pair, i) => {
      for (const g of Object.values(pair)) g.position.y = TILE_Y + (still ? 0 : 0.12 + Math.sin(t * 3 + i) * 0.1);
    });
    for (const side of /** @type {const} */ (["red", "blue"])) {
      const b = banners[side], on = moving === side;
      // 輪到誰下棋，那一隊的旗飄得急一點
      b.cloth.rotation.y = still ? 0 : (on ? 0.3 : 0.14) * Math.sin(t * (on ? 7 : 3) + (side === "red" ? 0 : 1.7));
    }
  }

  // ---------- 鏡頭 ----------
  const dirOf = (az, el, o = new V3()) => o.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  function goal(t, dt) {
    const fw = Math.max(80, width - free.left - free.right), fh = Math.max(80, height - free.top - free.bottom);
    const ox = (free.right - free.left) / 2 / width, oy = (free.bottom - free.top) / 2 / height;
    const fit = (w, h) => Math.max((h * height) / fh, (w * height) / fw) / 2 / HALF_FOV;
    if (view === "tour") {
      // 繞著島等速轉，遠近與高度慢慢變；減少動態時停在斜前方的全景
      if (!still) tourAz += dt * TOUR_DEG;
      const az = tourAz * DEG, el = (still ? 40 : 36 + 8 * Math.sin(t * 0.11)) * DEG;
      const sx = Math.abs(Math.cos(az)), sz = Math.abs(Math.sin(az));
      const near = still ? 1 : 0.78 + 0.22 * (0.5 + 0.5 * Math.sin(t * 0.13));
      return { f: new V3(0, 0.6, 0), az, el, d: fit((sx * W + sz * D) * near, ((sz * W + sx * D) * Math.sin(el) + 6) * near), ox, oy };
    }
    // 以棋面為中心，九格都留在圓鈕與題目框之間
    const span = BOARD + 0.25;
    return { f: new V3(0, TILE_Y, 0), az: 0, el: STRAIGHT, d: fit(span, span), ox, oy };
  }

  function aim(t, dt) {
    const to = goal(t, dt);
    // 巡禮可能繞了很多圈，開局只走到最近的正向角度
    if (pose) to.az += Math.round((pose.az - to.az) / (2 * Math.PI)) * 2 * Math.PI;
    const k = 1 - Math.exp(-dt * (view === "tour" ? 6 : 2.4));
    pose = !pose || still ? to : { f: pose.f.lerp(to.f, k), az: mix(pose.az, to.az, k), el: mix(pose.el, to.el, k), d: Math.exp(mix(Math.log(pose.d), Math.log(to.d), k)), ox: mix(pose.ox, to.ox, k), oy: mix(pose.oy, to.oy, k) };
    dirOf(pose.az, pose.el, cam.position).multiplyScalar(pose.d).add(pose.f); cam.lookAt(pose.f);
    cam.aspect = width / height; cam.setViewOffset(width, height, pose.ox * width, pose.oy * height, width, height); cam.updateMatrixWorld();
  }

  // 每格四個角投影到畫面，按鈕蓋住外接框
  const corner = new V3();
  function placeButtons() {
    buttons.forEach((el, i) => {
      if (!el) return;
      const c = cellAt(i), h = (CELL - GAP) / 2;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [dx, dz] of [[-h, -h], [h, -h], [-h, h], [h, h]]) {
        corner.set(c.x + dx, TILE_Y, c.z + dz).project(cam);
        const x = ((corner.x + 1) * width) / 2, y = ((1 - corner.y) * height) / 2;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      el.style.transform = `translate(${x0}px,${y0}px)`;
      el.style.width = `${x1 - x0}px`; el.style.height = `${y1 - y0}px`;
    });
  }

  function render(now, dt) {
    const t = now / 1000;
    acts = acts.filter((a) => {
      if (now < a.at) return true;
      const k = clamp((now - a.at) / a.ms); a.run(k); return k < 1;
    });
    idle(t, dt);
    aim(t, dt);
    renderer.render(scene, cam);
    if (view === "game") placeButtons();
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
  // 開發模式：給自己的引擎匯出場景（scripts/launcher/export-unit.mjs morris）。棋子是下棋時才做的，這裡各做一枚藏著當範本
  if (process.env.NODE_ENV !== "production") {
    const templates = /** @type {const} */ (["red", "blue"]).map((side) => { const g = piece(side); g.visible = false; root.add(g); return { o: g, role: "piece", i: side === "red" ? 0 : 1 }; });
    Object.assign(banners.red.cloth, { name: "cloth" }); Object.assign(banners.blue.cloth, { name: "cloth" });
    Object.assign(window, {
      __morris: {
        exportable: {
          scene, sun, cam,
          draw: () => { width ||= canvas.clientWidth; height ||= canvas.clientHeight; render(performance.now(), 0); },
          dyn: [
            ...tiles.map((o, i) => ({ o, role: "tile", i })),
            { o: banners.red.g, role: "banner", i: 0 }, { o: banners.blue.g, role: "banner", i: 1 },
            ...ghosts.flatMap((pair, i) => [{ o: pair.red, role: "ghostRed", i }, { o: pair.blue, role: "ghostBlue", i }]),
            ...templates,
          ],
          // 設定頁擺著的示範棋是執行時下的，不是場景
          get skip() { return pieces.filter(Boolean).map((p) => p.g); },
          mats: { plain: tileMat.plain, win: tileMat.win },
          extra: () => ({ FOV, CELL, GAP, RIM, MARGIN, BOARD, TILE_Y, W, D, TOUR_DEG }),
        },
      },
    });
  }

  return {
    /** insets 是畫布四邊被頂列、設定卡、題目框蓋住多少 */
    resize(w, h, insets) {
      const sized = w !== width || h !== height;
      width = w; height = h; if (EDGES.some((e) => insets[e] !== free[e])) free = { ...insets };
      if (w < 2 || h < 2) return;
      if (sized) { quality.size(w, h); render(performance.now(), 0); }
    },
    show(next) { view = next; },
    /** 九顆格子按鈕，照格子順序 */
    setButtons(list) { buttons = list; },
    /**
     * board 是九格是誰的；moving 是正在下棋的那隊，relocating 是要搬棋，selectedFrom 是搬棋選到的那枚。
     */
    setBoard({ board, moving, relocating, selectedFrom, winningLine }) {
      const added = [], removed = [];
      board.forEach((side, i) => {
        if (shown[i] === side) return;
        if (shown[i]) removed.push(i);
        if (side) added.push(i);
      });
      if (added.length === 1 && removed.length === 1 && shown[removed[0]] === board[added[0]] && !board[removed[0]]) move(removed[0], added[0]);
      else {
        for (const i of removed) remove(i);
        added.forEach((i, n) => add(i, board[i], n * 110));
      }
      shown = [...board];
      hint = { moving, relocating, selectedFrom, winningLine };
      tiles.forEach((t, i) => { t.material = winningLine?.includes(i) ? tileMat.win : tileMat.plain; });
      // 空格浮出正在下的那隊的淡棋：放棋時每個空格都有，搬棋要先選了才有
      ghosts.forEach((pair, i) => {
        const on = !!moving && !board[i] && (!relocating || selectedFrom !== null);
        pair.red.visible = on && moving === "red"; pair.blue.visible = on && moving === "blue";
      });
    },
    dispose() {
      quality.dispose();
      dead = true; cancelAnimationFrame(raf); canvas.removeEventListener("webglcontextlost", lost);
      scene.traverse((o) => o.geometry?.dispose());
      Object.values(ghostMat).forEach((m) => m.dispose());
      // 不強制收掉 context：開發模式掛兩次會拿同一張畫布再建一次
      renderer.dispose();
    },
  };
}
