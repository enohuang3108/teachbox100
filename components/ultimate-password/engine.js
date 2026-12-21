// 終極密碼的 3D 場景：浮島上一座方形石台，台面刻著魔法陣，範圍裡每個數字一個方洞，10 個一排。
// 只播放邏輯已經決定的事：setBoard 給範圍、選到哪個洞、放過石頭的洞、破解或爆炸。每個洞都能放，
// 密碼還可能在的洞淡淡發光，鏡頭跟著範圍拉近。點洞由畫面上的透明按鈕負責，這裡每幀把按鈕擺到洞上。
import * as THREE from "three";
import { createQuality } from "@/lib/three-quality";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createToon } from "@/components/cannon/toon";
import { clamp, kit, mix } from "@/components/home/islands/models";

const V3 = THREE.Vector3, DEG = Math.PI / 180, FOV = 24, HALF_FOV = Math.tan((FOV / 2) * DEG);
/** 方形台面的半邊長、台面高度 */
const HALF = 11, TOP = 1.95;
/** 洞距最大多少：範圍小時洞不會大到像碗 */
const MAX_PITCH = 2.3;
/** 方洞半邊長占洞距多少：洞之間留寬一點，不密 */
const HOLE = 0.24;
// 遊玩時跟圈叉、領地戰一樣從正上方看；差 0.1 度讓鏡頭分得出哪邊是上
const STRAIGHT = 89.9 * DEG;
const TOUR_DEG = 5;
const EDGES = /** @type {const} */ (["top", "right", "bottom", "left"]);
// 方洞排成格子、洞距拉開、每個稍微歪一點：一大片一樣的深色圓洞會讓人起雞皮疙瘩（密集恐懼）
const COLOR = {
  floor: new THREE.Color("#554c41"),
  wall: new THREE.Color("#7f7566"),
  lip: new THREE.Color("#988f7e"),
};

/**
 * 數字排成正方形（範圍只能選 36、100、144、324），從左上往右、一排排往下，跟百數表一樣。
 * @param {number} count
 */
export function grid(count) {
  const cols = Math.ceil(Math.sqrt(count)), rows = Math.ceil(count / cols);
  const pitch = Math.min(MAX_PITCH, (HALF * 2 - 2.6) / Math.max(cols, rows));
  const pts = Array.from({ length: count }, (_, i) => [((i % cols) - (cols - 1) / 2) * pitch, (Math.floor(i / cols) - (rows - 1) / 2) * pitch]);
  return { pitch, pts, cols, rows };
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ reducedMotion: boolean, onLost: () => void }} options
 */
export function createPasswordEngine(canvas, { reducedMotion: still, onLost }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 2, 900);
  // 方向光只拿來投影子，明暗由三色平塗決定
  const sun = new THREE.DirectionalLight("#ffffff", 1); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  // 效能好的裝置照 DPR；記憶體小或跑不動才降畫布像素與陰影（lib/three-quality.ts）
  const quality = createQuality(renderer, { cap: 1.75, lights: [sun], scene });
  const toon = createToon(); toon.sideRight.value.set(0.92, 0, -0.39);
  const K = kit(toon);
  const sand = K.m("#d8c8a6", { top: "#f4ead0", right: "#c2b08c" });
  const sandDeep = K.m("#c9b791", { top: "#e6d8b8", right: "#ae9b76" });
  const face = K.m("#998f7e", { top: "#b3aa99", right: "#82796a" });
  const pebbleMat = K.m("#56637a", { top: "#7a89a3", right: "#445066" });
  const tint = K.m("#ffffff", { top: "#ffffff", right: "#ffffff", tint: 1 });

  // ---------- 島：草地、兩層沙岩台座、灰石台面 ----------
  // 島要大到遊玩時從正上方看，整個畫面都還在島上；斜看（設定頁）時才看得到島浮著
  const root = new THREE.Group(); scene.add(root);
  const W = 66, D = 54;
  K.base(root, W, D, "#a66a4a", "#c58a5f", "#74452f", "#5fae8c", "#80cba7");
  // 兩層沙岩台座，上面一塊灰石板
  K.rbox(HALF * 2 + 3, 0.6, HALF * 2 + 3, 0.2, "#c9b791", root, 0, 0.3, 0).material = sandDeep;
  K.rbox(HALF * 2 + 1.5, 0.95, HALF * 2 + 1.5, 0.22, "#d8c8a6", root, 0, 0.6 + 0.475, 0).material = sand;
  K.rbox(HALF * 2, TOP - 1.5, HALF * 2, 0.16, "#998f7e", root, 0, 1.5 + (TOP - 1.5) / 2, 0).material = face;
  // 台座正面一道階梯，看得出是座台子
  for (const [w, y, z] of [[5.2, 0.15, HALF + 2.1], [4.6, 0.45, HALF + 1.55]]) K.rbox(w, 0.32, 0.9, 0.1, "#d8c8a6", root, 0, y, z).material = sand;
  let seed = 131; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // 階梯前一條踏石小路，一路通到島的前緣
  const PATH_W = 2.6;
  for (let z = HALF + 3.4, i = 0; z < D / 2 - 0.8; z += 1.45, i++) {
    const w = 1.5 + rnd() * 0.5, x = (i % 2 ? 0.35 : -0.35) + (rnd() - 0.5) * 0.3;
    K.rbox(w, 0.16, 1.05, 0.12, "#d8c8a6", root, x, 0.08, z).material = sand;
  }
  // 台子四周一圈立石；破解時一根根亮起來（立石點陣）
  const pillars = [], ring = HALF + 3.4;
  for (const [x, z] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [-0.5, 1], [0.5, 1]].map(([u, v]) => [u * ring, v * ring])) {
    const h = 2.4 + rnd() * 1.4;
    const stone = K.rbox(1.15, h, 0.85, 0.22, "#998f7e", root, x, h / 2, z);
    stone.material = face; stone.rotation.set((rnd() - 0.5) * 0.12, Math.atan2(x, z) + (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.12);
    pillars.push({ x, z, h, rot: stone.rotation.clone() });
  }
  /** 離台子多遠（方形的距離） */
  const away = (x, z) => Math.max(Math.abs(x), Math.abs(z)) - HALF;
  // 草地上一叢叢小樹林，樹林之間留草地；台子附近只放矮的灌木、花、石頭
  const placed = [];
  const clear = (x, z, gap) => placed.every(([px, pz, pr]) => Math.hypot(px - x, pz - z) > pr + gap);
  const groves = [];
  while (groves.length < 13) {
    const x = (rnd() - 0.5) * (W - 6), z = (rnd() - 0.5) * (D - 6);
    if (away(x, z) > 8 && !(Math.abs(x) < PATH_W + 3 && z > HALF) && groves.every(([gx, gz]) => Math.hypot(gx - x, gz - z) > 9)) groves.push([x, z, 2.6 + rnd() * 1.8]);
  }
  for (let tries = 0; tries < 2600; tries++) {
    const x = (rnd() - 0.5) * (W - 2.6), z = (rnd() - 0.5) * (D - 2.6);
    if (away(x, z) < 3) continue;
    if (Math.abs(x) < PATH_W && z > HALF) continue;
    if (pillars.some((p) => Math.hypot(p.x - x, p.z - z) < 1.8)) continue;
    const grove = groves.some(([gx, gz, gr]) => Math.hypot(gx - x, gz - z) < gr);
    if (!grove && rnd() > 0.05) continue;
    const pick = rnd(), size = 0.6 + rnd() * 0.45;
    const tall = grove && away(x, z) > 6;
    const kind = !tall ? (pick < 0.55 ? "bush" : pick < 0.8 ? "rock" : "flower") : pick < 0.42 ? "round" : pick < 0.78 ? "pine" : pick < 0.9 ? "bush" : "rock";
    const radius = kind === "round" || kind === "pine" ? 1.05 * size : kind === "flower" ? 0.35 : 0.7 * size;
    if (!clear(x, z, 0.35)) continue;
    placed.push([x, z, radius]);
    if (kind === "round") K.round(root, x, z, size);
    else if (kind === "pine") K.pine(root, x, z, size);
    else if (kind === "rock") K.rock(root, x, z, 0.32 + rnd() * 0.3);
    else if (kind === "bush") {
      for (const [dx, dz, s2] of [[0, 0, 0.62], [0.42, 0.18, 0.46], [-0.38, 0.22, 0.42]]) {
        const ball = K.mesh(new THREE.SphereGeometry(1, 14, 10), K.m("#4fae7d", { top: "#6cc493" }), root, x + dx * size, 0.32 * size, z + dz * size);
        ball.scale.set(s2 * size, s2 * size * 0.8, s2 * size);
      }
    } else {
      // 一小簇花：細梗頂一顆色球
      const hue = ["#f2c14e", "#f08aa0", "#ffffff", "#b2bff2"][Math.floor(rnd() * 4)];
      for (let k = 0; k < 3; k++) {
        const fx = x + (rnd() - 0.5) * 0.6, fz = z + (rnd() - 0.5) * 0.6;
        K.cyl(0.03, 0.03, 0.35, "#4f9a6c", root, fx, 0.17, fz, 5);
        K.mesh(new THREE.SphereGeometry(0.11, 8, 6), K.m(hue), root, fx, 0.38, fz);
      }
    }
  }
  K.bake(root, []);
  const half = W / 2 + 4;
  sun.target.position.set(0, 0, 0); sun.position.set(-18, 40, 26);
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 180 }); sun.shadow.camera.updateProjectionMatrix();

  // ---------- 魔法陣：刻在台面上的線，平常是刻痕的深色，破解時從那個洞往外一路亮起來 ----------
  const carve = new THREE.ShaderMaterial({
    uniforms: {
      uDark: { value: new THREE.Color("#7a7162") }, uGlow: { value: new THREE.Color("#ffd75e") }, uHot: { value: new THREE.Color("#fffbe6") },
      uOrigin: { value: new THREE.Vector2() }, uFront: { value: -1 }, uK: { value: 0 },
    },
    vertexShader: `varying vec2 vXZ; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vXZ = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uDark, uGlow, uHot; uniform vec2 uOrigin; uniform float uFront, uK; varying vec2 vXZ;
      void main(){
        float d = distance(vXZ, uOrigin);
        float lit = smoothstep(uFront, uFront - 2.5, d) * uK;
        float edge = exp(-pow((d - uFront) / 0.9, 2.0)) * uK;
        gl_FragColor = vec4(mix(mix(uDark, uGlow, lit), uHot, edge * 0.85), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const lines = [];
  /** 一條平貼在台面上的帶子；破解時另一份寬的當光暈 */
  function strip(points, width, closed = false) {
    band(points, width, closed, TOP + 0.012, lines);
    band(points, width + 0.34, closed, TOP + 0.016, halos);
  }
  const halos = [];
  function band(points, width, closed, y, into) {
    const pos = [], n = points.length;
    for (let i = 0; i < n; i++) {
      const [x, z] = points[i], prev = points[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], next = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      let tx = next[0] - prev[0], tz = next[1] - prev[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      pos.push(x - tz * width / 2, y, z + tx * width / 2, x + tz * width / 2, y, z - tx * width / 2);
    }
    const index = [];
    for (let i = 0; i < (closed ? n : n - 1); i++) { const a = i * 2, b = ((i + 1) % n) * 2; index.push(a, b, a + 1, a + 1, b, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(index);
    into.push(geo);
  }
  const circle = (r, n = 96) => Array.from({ length: n }, (_, i) => [r * Math.sin((i / n) * 2 * Math.PI), -r * Math.cos((i / n) * 2 * Math.PI)]);
  const polygon = (r, n, turn = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI + turn; return [r * Math.sin(a), -r * Math.cos(a)]; });
  const squareLine = (h) => [[-h, -h], [h, -h], [h, h], [-h, h]];
  // 外圈雙方框，中間一圈符文：短刻線、菱形、小圈輪流
  strip(squareLine(HALF - 0.35), 0.18, true); strip(squareLine(HALF - 1.25), 0.12, true); strip(squareLine(HALF - 1.45), 0.06, true);
  const band0 = HALF - 0.8;
  for (let i = 0, t = -band0 + 0.7; t < band0 - 0.5; t += 1.4, i++) {
    for (const [cx, cz, nx, nz] of [[t, -band0, 0, 1], [band0, t, 1, 0], [-t, band0, 0, 1], [-band0, -t, 1, 0]]) {
      if (i % 3 === 0) strip([[cx - nx * 0.28, cz - nz * 0.28], [cx + nx * 0.28, cz + nz * 0.28]], 0.09);
      else if (i % 3 === 1) strip(polygon(0.2, 4).map(([x, z]) => [x + cx, z + cz]), 0.06, true);
      else strip(circle(0.13, 12).map(([x, z]) => [x + cx, z + cz]), 0.05, true);
    }
  }
  // 洞底下整面的魔法陣：大圓、六芒星
  strip(circle(HALF - 1.6, 160), 0.1, true); strip(polygon(HALF - 1.6, 3), 0.11, true); strip(polygon(HALF - 1.6, 3, Math.PI), 0.11, true);
  const holes = { mesh: [], pts: [], pitch: 1, count: 0, low: 0 };
  // 光暈：同一道波前，暖色往外暈開，疊加上去
  const haloMat = carve.clone();
  haloMat.transparent = true; haloMat.depthWrite = false; haloMat.blending = THREE.AdditiveBlending;
  haloMat.uniforms = carve.uniforms;
  haloMat.fragmentShader = `uniform vec3 uGlow; uniform vec2 uOrigin; uniform float uFront, uK; varying vec2 vXZ;
    void main(){
      float d = distance(vXZ, uOrigin);
      float a = smoothstep(uFront, uFront - 2.5, d) * uK * 0.28;
      gl_FragColor = vec4(uGlow, a);
    }`;
  const center = new THREE.Mesh(new THREE.BufferGeometry(), carve); root.add(center);
  const centerHalo = new THREE.Mesh(new THREE.BufferGeometry(), haloMat); centerHalo.renderOrder = 1; root.add(centerHalo);
  const carving = new THREE.Mesh(mergeLines(lines), carve); root.add(carving);
  const carvingHalo = new THREE.Mesh(mergeLines(halos), haloMat); carvingHalo.renderOrder = 1; root.add(carvingHalo);
  function mergeLines(from) {
    const pos = [], index = []; let base = 0;
    for (const g of from.splice(0)) { pos.push(...g.attributes.position.array); for (const i of g.index.array) index.push(i + base); base += g.attributes.position.count; g.dispose(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(index); return geo;
  }

  // ---------- 洞：方的，外緣一圈、內壁亮的一條、洞底；還可能的洞外面一圈淡淡的光 ----------
  /** 平躺的圓角方塊，half 是半邊長 */
  function square(half, round) {
    const sh = new THREE.Shape(), a = half - round;
    sh.moveTo(-a, -half); sh.lineTo(a, -half); sh.absarc(a, -a, round, -Math.PI / 2, 0, false);
    sh.lineTo(half, a); sh.absarc(a, a, round, 0, Math.PI / 2, false);
    sh.lineTo(-a, half); sh.absarc(-a, a, round, Math.PI / 2, Math.PI, false);
    sh.lineTo(-half, -a); sh.absarc(-a, -a, round, Math.PI, Math.PI * 1.5, false);
    return new THREE.ShapeGeometry(sh, 4).rotateX(-Math.PI / 2);
  }
  const lipGeo = square(1.2, 0.26), wallGeo = square(1, 0.2), floorGeo = square(0.86, 0.14);
  /** 每個洞稍微歪多少（正負 12 度），固定亂數，重整也一樣；排成格子還看得出一排排 */
  const angleOf = (i) => (((((Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1) + 1) % 1) - 0.5) * 0.42;
  const place = (im, i, x, y, z, size, a) => im.setMatrixAt(i, m4.makeRotationY(a).scale(new V3(size, 1, size)).setPosition(x, y, z));
  // 光圈畫成一片薄板：亮度放在每個洞的 instanceColor.r，貼著洞緣最亮、往外淡掉
  const ringMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color("#ffd66b") }, uK: { value: 1 } },
    vertexShader: `varying vec2 vUv; varying float vOn; void main(){ vUv = uv; vOn = 1.0;
      #ifdef USE_INSTANCING_COLOR
        vOn = instanceColor.r;
      #endif
      gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uK; varying vec2 vUv; varying float vOn;
      void main(){
        // 圓角方形的距離，光圈跟著方洞的形狀
        vec2 q = abs(vUv - 0.5) * 2.0;
        float d = pow(pow(q.x, 4.0) + pow(q.y, 4.0), 0.25);
        float a = exp(-pow((d - 0.56) / 0.13, 2.0)) * step(0.46, d) * vOn * uK;
        gl_FragColor = vec4(uColor, a);
      }`,
  });
  const ringGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  /** 每個洞的光現在多亮、要亮到多少、幾時開始變 */
  let lit = new Float32Array(0), litTo = new Float32Array(0), litAt = new Float32Array(0), rings = null;
  const m4 = new THREE.Matrix4(), c3 = new THREE.Color();
  function layout(count) {
    for (const o of [...holes.mesh, rings].filter(Boolean)) { root.remove(o); o.dispose(); }
    const { pitch, pts, cols, rows } = grid(count);
    const r = pitch * HOLE;
    holes.mesh = [[lipGeo, 0.004], [wallGeo, 0.008], [floorGeo, 0.012]].map(([geo, lift], layer) => {
      const im = new THREE.InstancedMesh(geo, tint, count);
      im.receiveShadow = true;
      pts.forEach(([x, z], i) => {
        // 光從左前方來，洞底往左下偏，露出右上那條被照亮的內壁
        const off = layer === 2 ? r * 0.14 : 0;
        place(im, i, x - off, TOP + 0.02 + lift, z + off, r, angleOf(i));
        im.setColorAt(i, layer === 0 ? COLOR.lip : layer === 1 ? COLOR.wall : COLOR.floor);
      });
      root.add(im); return im;
    });
    Object.assign(holes, { pts, pitch, count });
    rings = new THREE.InstancedMesh(ringGeo, ringMat, count); rings.renderOrder = 2; rings.frustumCulled = false;
    pts.forEach(([x, z], i) => { place(rings, i, x, TOP + 0.05, z, r * 2.2, angleOf(i)); rings.setColorAt(i, c3.setRGB(0, 0, 0)); });
    root.add(rings);
    lit = new Float32Array(count); litTo = new Float32Array(count); litAt = new Float32Array(count);
    holes.box = { x0: pts[0][0], x1: pts[Math.min(cols, count) - 1][0], z0: pts[0][1], z1: pts[count - 1][1] };
    // 每一排刻一道溝，把 10 個洞串成一排
    center.geometry.dispose();
    for (let row = 0; row < rows; row++) {
      const first = pts[row * cols], last = pts[Math.min(count, (row + 1) * cols) - 1];
      strip([[first[0] - pitch * 0.5, first[1]], [last[0] + pitch * 0.5, first[1]]], Math.max(0.05, pitch * 0.07));
    }
    center.geometry = mergeLines(lines);
    centerHalo.geometry.dispose(); centerHalo.geometry = mergeLines(halos);
  }
  const holeAt = (n, o = new V3()) => {
    const p = holes.pts[clamp(n - holes.low, 0, holes.count - 1)] ?? [0, 0];
    return o.set(p[0], TOP, p[1]);
  };

  const angleAt = (n) => angleOf(clamp(n - holes.low, 0, holes.count - 1));

  // ---------- 石頭：方塊，選洞時浮在洞上，按下去就轉正掉進洞；放過的都留在洞裡 ----------
  const pebbleGeo = new RoundedBoxGeometry(2, 2, 2, 3, 0.42);
  function pebble() {
    const o = new THREE.Mesh(pebbleGeo, pebbleMat); o.castShadow = o.receiveShadow = true; o.visible = false; root.add(o); return o;
  }
  const hover = pebble(), crown = pebble(), rests = [];
  const pebbleSize = () => holes.pitch * HOLE * 0.78;
  function seat(o, n, y = 0) {
    holeAt(n, o.position); const s = pebbleSize();
    o.scale.set(s, s * 0.5, s); o.position.y = TOP + s * 0.15 + y; o.rotation.set(0, angleAt(n), 0); o.visible = true;
  }

  // 洞亮起來：一圈暖光蓋在洞上
  const glowMat = new THREE.MeshBasicMaterial({ color: "#ffd75e", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const glow = new THREE.Mesh(square(1, 0.3), glowMat); glow.renderOrder = 2; root.add(glow);

  // ---------- 立石點陣：立石四面刻著符文，破解時離密碼洞近的先亮、頂上點一顆光，接著光在立石之間連成一圈 ----------
  const GOLD = new THREE.Color("#ffd75e"), CARVED = new THREE.Color("#6f675a");
  /** 一團中間亮、外圈淡的光，立石頂的光點與數字的光暈共用 */
  const glowTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,250,225,1)"); gr.addColorStop(0.35, "rgba(255,215,94,0.6)"); gr.addColorStop(1, "rgba(255,200,80,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const slitGeo = new THREE.PlaneGeometry(0.12, 1), diaGeo = new THREE.PlaneGeometry(0.2, 0.2);
  const shrine = pillars.map((p) => {
    const g = new THREE.Group(); g.position.set(p.x, p.h / 2, p.z); g.rotation.copy(p.rot); root.add(g);
    const rune = new THREE.MeshBasicMaterial({ color: CARVED.clone() });
    // 四面各一道直刻線，上下各一顆菱形；貼在石面外一點點
    for (const [nx, nz, off] of [[0, 1, 0.431], [0, -1, 0.431], [1, 0, 0.581], [-1, 0, 0.581]]) {
      const side = new THREE.Group(); side.position.set(nx * off, 0, nz * off); side.rotation.y = Math.atan2(nx, nz); g.add(side);
      const slit = new THREE.Mesh(slitGeo, rune); slit.scale.y = p.h * 0.5; slit.position.y = p.h * 0.02; side.add(slit);
      for (const y of [-0.36, 0.36]) { const d = new THREE.Mesh(diaGeo, rune); d.position.y = p.h * y; d.rotation.z = Math.PI / 4; side.add(d); }
    }
    const orb = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: GOLD, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    orb.position.set(p.x, p.h + 0.75, p.z); orb.scale.setScalar(0.001); root.add(orb);
    return { p, rune, orb, rank: 0 };
  });
  // 繞一圈相鄰的兩根立石之間各一道光：細的芯加一層粗的光暈
  const around = [...shrine].sort((a, b) => Math.atan2(a.p.x, a.p.z) - Math.atan2(b.p.x, b.p.z));
  const coreGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 8, 1, true).translate(0, 0.5, 0);
  const haloGeo = new THREE.CylinderGeometry(0.22, 0.22, 1, 10, 1, true).translate(0, 0.5, 0);
  const linkCore = new THREE.MeshBasicMaterial({ color: "#fff1c4", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const linkHalo = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending });
  const links = around.map((a, i) => {
    const b = around[(i + 1) % around.length];
    const from = a.orb.position.clone(), dir = b.orb.position.clone().sub(from), len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir.normalize());
    const parts = [new THREE.Mesh(coreGeo, linkCore), new THREE.Mesh(haloGeo, linkHalo)];
    for (const m of parts) { m.position.copy(from); m.quaternion.copy(q); m.visible = false; m.renderOrder = 3; root.add(m); }
    return { parts, len };
  });
  /** 破解演出的時間軸（ms，從石頭落進洞算）；改了要一起改 WinCelebration.tsx 的 OPEN_MS */
  const SOLVE = { ignite: 1900, gap: 170, link: 80 };
  const linkAt = SOLVE.ignite + shrine.length * SOLVE.gap + 100;
  /** 光圈連完、開鎖聲與「破解成功！」出來的時候 */
  const doneAt = linkAt + links.length * SOLVE.link + 120;

  // ---------- 狀態 ----------
  let board = { low: 0, high: -1, rangeLow: 0, rangeHigh: -1, guess: null, picking: false, solved: null, lost: null };
  let view = "tour", width = 0, height = 0, free = { top: 0, right: 0, bottom: 0, left: 0 };
  let pose = null, tourAz = -24, buttonsRef = { current: [] };
  /** 破解演出從哪一刻開始；null 是沒在演 */
  let solvedAt = null, drop = null;
  /** 運鏡從哪個鏡頭位置開始（破解那一刻的鏡頭） */
  let cineFrom = null;

  function setBoard(next) {
    const count = next.high - next.low + 1;
    if (count !== holes.count || next.low !== holes.low) { holes.low = next.low; layout(count); }
    const prev = board; board = next;
    const now = performance.now();
    // 還可能的洞亮起來，範圍縮小時從猜的那洞往外一個個暗下去；爆炸時只剩密碼那洞，破解時全暗
    const from = next.guess ?? next.rangeLow;
    for (let i = 0; i < count; i++) {
      const n = next.low + i;
      const to = next.solved !== null ? 0 : next.lost !== null ? (n === next.lost ? 1 : 0) : n >= next.rangeLow && n <= next.rangeHigh ? 1 : 0;
      if (litTo[i] !== to) { litTo[i] = to; litAt[i] = still ? 0 : now + 200 + Math.abs(n - from) * Math.min(18, 700 / count); }
    }
    // 放過石頭的洞
    const stones = next.stones ?? [];
    while (rests.length < stones.length) rests.push(pebble());
    rests.forEach((o, i) => { if (i < stones.length) seat(o, stones[i]); else o.visible = false; });
    // 剛按下去的那顆：從浮著的位置掉進洞
    const dropped = prev.picking && !next.picking && prev.guess !== null;
    if (dropped) drop = { at: still ? -Infinity : now, n: prev.guess };
    else if (next.picking || stones.includes(drop?.n)) drop = null;
    if (next.solved !== null) {
      // 剛按下去的那顆自己會掉進去，不用再擺一顆
      if (drop?.n === next.solved) crown.visible = false; else seat(crown, next.solved);
      if (prev.solved !== next.solved) {
        solvedAt = still ? -Infinity : now + (dropped ? 320 : 0);
        const p = holeAt(next.solved); carve.uniforms.uOrigin.value.set(p.x, p.z);
        // 離密碼洞近的立石先亮
        [...shrine].sort((a, b) => Math.hypot(a.p.x - p.x, a.p.z - p.z) - Math.hypot(b.p.x - p.x, b.p.z - p.z)).forEach((s, i) => { s.rank = i; });
        cineFrom = pose && view === "game" ? { ...pose, f: pose.f.clone() } : null;
      }
    } else { solvedAt = null; crown.visible = false; }
  }

  function animateHoles(now, t) {
    if (!rings) return;
    // 整片一起慢慢呼吸：最暗幾乎看不到、最亮也只是淡淡一圈
    ringMat.uniforms.uK.value = still ? 0.16 : 0.04 + 0.18 * (0.5 + 0.5 * Math.sin(t * 1.5));
    let dirty = false;
    for (let i = 0; i < holes.count; i++) {
      if (lit[i] === litTo[i] || now < litAt[i]) continue;
      lit[i] = litTo[i] > lit[i] ? Math.min(1, lit[i] + 0.07) : Math.max(0, lit[i] - 0.07);
      rings.setColorAt(i, c3.setRGB(lit[i], 0, 0)); dirty = true;
    }
    if (dirty) rings.instanceColor.needsUpdate = true;
  }

  function animateStones(t, now) {
    const s = pebbleSize();
    if (board.picking && board.guess !== null && board.solved === null) {
      // 浮在選到的洞上慢慢上下
      // 浮著時輕輕搖，角度大致對著洞，掉下去剛好放得進
      holeAt(board.guess, hover.position); hover.scale.set(s, s * 0.5, s);
      hover.position.y = TOP + s * 2.4 + (still ? 0 : Math.sin(t * 3) * s * 0.35);
      hover.rotation.set(still ? 0 : Math.sin(t * 2.1) * 0.12, angleAt(board.guess) + (still ? 0 : Math.sin(t * 1.3) * 0.25), still ? 0 : Math.cos(t * 1.7) * 0.12); hover.visible = true;
    } else if (drop) {
      // 掉進洞裡就停在那，等 stones 更新換成留下的那顆
      const k = clamp((now - drop.at) / 300); holeAt(drop.n, hover.position);
      hover.position.y = TOP + s * 0.15 + s * 2.25 * (1 - k * k); hover.rotation.set(0, angleAt(drop.n), 0); hover.visible = true;
    } else hover.visible = false;
  }

  function animateSolve(now, t) {
    if (solvedAt === null) {
      carve.uniforms.uK.value = Math.max(0, carve.uniforms.uK.value - 0.04);
      glowMat.opacity = Math.max(0, glowMat.opacity - 0.05);
      for (const s of shrine) { s.rune.color.lerp(CARVED, 0.1); s.orb.material.opacity = Math.max(0, s.orb.material.opacity - 0.05); }
      for (const l of links) for (const m of l.parts) m.visible = false;
      return;
    }
    const e = now - solvedAt, p = holeAt(board.solved);
    // 洞先亮，刻紋從洞往外亮過整面
    const s = holes.pitch * 0.5;
    glow.position.set(p.x, TOP + 0.05, p.z); glow.rotation.y = angleAt(board.solved); glow.scale.setScalar(s * (1 + 0.08 * Math.sin(t * 4)));
    glowMat.opacity = clamp(e / 400) * 0.95;
    carve.uniforms.uK.value = clamp((e - 300) / 300);
    carve.uniforms.uFront.value = still ? 40 : Math.max(0, (e - 400) / 1600) * 26;
    // 立石一根根亮：符文變金、頂上的光點亮一下再穩住
    for (const st of shrine) {
      const k = clamp((e - SOLVE.ignite - st.rank * SOLVE.gap) / 260);
      st.rune.color.copy(CARVED).lerp(GOLD, k);
      st.orb.material.opacity = k * 0.95;
      const pop = k < 1 ? 1 + Math.sin(k * Math.PI) * 0.6 : 1 + (still ? 0 : Math.sin(t * 4 + st.rank) * 0.07);
      st.orb.scale.setScalar(Math.max(0.001, 1.9 * k * pop));
    }
    // 光沿著立石一段段連成一圈
    links.forEach((l, i) => {
      const k = clamp((e - linkAt - i * SOLVE.link) / 220);
      for (const m of l.parts) { m.visible = k > 0; m.scale.set(1, Math.max(0.001, l.len * k), 1); }
    });
  }

  // ---------- 鏡頭 ----------
  const dirOf = (az, el, o = new V3()) => o.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  function goal(t, dt) {
    const fw = Math.max(80, width - free.left - free.right), fh = Math.max(80, height - free.top - free.bottom);
    const ox = (free.right - free.left) / 2 / width, oy = (free.bottom - free.top) / 2 / height;
    const fit = (w, h) => Math.max((h * height) / fh, (w * height) / fw) / 2 / HALF_FOV;
    if (view === "tour") {
      if (!still) tourAz += dt * TOUR_DEG;
      const az = tourAz * DEG, el = (still ? 42 : 40 + 6 * Math.sin(t * 0.11)) * DEG;
      const sx = Math.abs(Math.cos(az)), sz = Math.abs(Math.sin(az));
      // 框島的中間一大塊：島很大，整座框進來台子會太小
      const tw = W * 0.62, td = D * 0.62;
      return { f: new V3(0, 1.2, 0), az, el, d: fit(sx * tw + sz * td, (sz * tw + sx * td) * Math.sin(el) + 5), ox, oy };
    }
    if (solvedAt !== null && view === "game") {
      // 重整後直接在破解畫面：沒有剛才的鏡頭，從正上方看整塊石板開始
      cineFrom ??= { f: new V3(0, TOP, 0), az: 0, el: STRAIGHT, d: fit(HALF * 2, HALF * 2) };
      return { ...cine(performance.now() - solvedAt, fit), ox, oy, cut: true };
    }
    // 爆炸時看整個台面，只剩密碼那個洞開著
    if (board.lost !== null) {
      const { x0, x1, z0, z1 } = holes.box, pad = holes.pitch;
      return { f: new V3((x0 + x1) / 2, TOP, (z0 + z1) / 2), az: 0, el: STRAIGHT, d: fit(x1 - x0 + pad * 2, z1 - z0 + pad * 2), ox, oy };
    }
    // 框住範圍裡的洞，範圍縮小就跟著拉近；外圈只留不到一個洞距
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    const lo = board.solved ?? board.rangeLow, hi = board.solved ?? board.rangeHigh;
    for (let n = lo; n <= hi; n++) { const p = holeAt(n); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const pad = holes.pitch * 0.7, least = holes.pitch * 4;
    const w = Math.max(least, x1 - x0 + pad * 2), h = Math.max(least, z1 - z0 + pad * 2);
    return { f: new V3((x0 + x1) / 2, TOP, (z0 + z1) / 2), az: 0, el: STRAIGHT, d: fit(w, h), ox, oy };
  }

  /**
   * 破解運鏡：特寫那個洞 → 壓低繞著石台走、看立石一根根亮 → 升高看整圈光。
   * 關鍵格之間用 Catmull-Rom 串起來，一路連續不停頓。
   */
  function cine(e, fit) {
    const p = holeAt(board.solved), pd = holes.pitch;
    const keys = [
      [0, cineFrom.f.x, cineFrom.f.y, cineFrom.f.z, cineFrom.az, cineFrom.el, Math.log(cineFrom.d)],
      [1100, p.x, TOP, p.z, 0, 58 * DEG, Math.log(fit(pd * 5, pd * 5))],
      [SOLVE.ignite, 0, TOP + 0.6, 0, 65 * DEG, 20 * DEG, Math.log(fit(HALF * 2.2, HALF * 1.1))],
      [linkAt, 0, TOP + 0.9, 0, -40 * DEG, 15 * DEG, Math.log(fit(HALF * 2, HALF))],
      [doneAt + 900, 0, TOP + 2.4, 0, -20 * DEG, 40 * DEG, Math.log(fit(HALF * 2.7, HALF * 2))],
    ];
    const last = keys.length - 1, at = Math.min(e, keys[last][0]);
    let i = 0; while (i < last - 1 && at > keys[i + 1][0]) i++;
    const u = clamp((at - keys[i][0]) / (keys[i + 1][0] - keys[i][0]));
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(last, i + 2)];
    const cr = (j) => 0.5 * (2 * k1[j] + (-k0[j] + k2[j]) * u + (2 * k0[j] - 5 * k1[j] + 4 * k2[j] - k3[j]) * u * u + (-k0[j] + 3 * k1[j] - 3 * k2[j] + k3[j]) * u * u * u);
    return { f: new V3(cr(1), cr(2), cr(3)), az: cr(4), el: cr(5), d: Math.exp(cr(6)) };
  }

  function aim(t, dt) {
    const to = goal(t, dt);
    if (pose) to.az += Math.round((pose.az - to.az) / (2 * Math.PI)) * 2 * Math.PI;
    const k = 1 - Math.exp(-dt * (view === "tour" ? 6 : 3.2));
    pose = !pose || still || to.cut ? to : { f: pose.f.lerp(to.f, k), az: mix(pose.az, to.az, k), el: mix(pose.el, to.el, k), d: Math.exp(mix(Math.log(pose.d), Math.log(to.d), k)), ox: mix(pose.ox, to.ox, k), oy: mix(pose.oy, to.oy, k) };
    dirOf(pose.az, pose.el, cam.position).multiplyScalar(pose.d).add(pose.f); cam.lookAt(pose.f);
    cam.aspect = width / height; cam.setViewOffset(width, height, pose.ox * width, pose.oy * height, width, height); cam.updateMatrixWorld();
  }

  // 每個洞投影到畫面，按鈕以洞為中心、邊長一個洞距
  const at = new V3(), side = new V3();
  /** 一個洞距在畫面上幾 px */
  function pitchPx() {
    holeAt(board.rangeLow, at); side.copy(at).x += holes.pitch;
    at.project(cam); side.project(cam);
    return (Math.abs(side.x - at.x) * width) / 2;
  }
  function placeButtons() {
    const list = buttonsRef.current ?? [];
    // 洞夠大每個都寫數字；太密只寫整十與範圍兩端，當路標
    const size = pitchPx() * 0.94, every = size >= 26;
    const font = `${every ? Math.min(size * 0.36, 30) : Math.max(11, size * 0.5)}px`;
    list.forEach((el, i) => {
      if (!el || el.hidden) return;
      const p = holes.pts[i]; if (!p) return;
      at.set(p[0], TOP, p[1]).project(cam);
      el.style.transform = `translate(${((at.x + 1) * width) / 2 - size / 2}px,${((1 - at.y) * height) / 2 - size / 2}px)`;
      el.style.width = el.style.height = `${size}px`;
      const n = holes.low + i;
      el.style.fontSize = every || n % 10 === 0 || n === board.rangeLow || n === board.rangeHigh ? font : "0px";
    });
  }

  function render(now, dt) {
    const t = now / 1000;
    animateHoles(now, t);
    animateStones(t, now);
    animateSolve(now, t);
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

  return {
    /** insets 是畫布四邊被頂列、設定卡、題目框蓋住多少 */
    resize(w, h, insets) {
      const sized = w !== width || h !== height;
      width = w; height = h; if (EDGES.some((e) => insets[e] !== free[e])) free = { ...insets };
      if (w < 2 || h < 2) return;
      if (sized) { quality.size(w, h); render(performance.now(), 0); }
    },
    show(next) { view = next; },
    /** 照數字順序的洞按鈕；傳 ref，數量跟著範圍變 */
    setButtons(ref) { buttonsRef = ref; },
    setBoard,
    dispose() {
      quality.dispose();
      dead = true; cancelAnimationFrame(raf); canvas.removeEventListener("webglcontextlost", lost);
      scene.traverse((o) => o.geometry?.dispose());
      [carve, haloMat, glowMat, ringMat, linkCore, linkHalo, ...shrine.flatMap((st) => [st.rune, st.orb.material])].forEach((m) => m.dispose());
      glowTex.dispose();
      renderer.dispose();
    },
  };
}
