// 教學單元的 3D 底：首頁那個世界裡的一塊地。台地、溪、鐵軌、混合林、羊與人、季節配色都跟首頁共用，
// 各單元只寫自己的主角（components/<單元>/place.js），放在原點、正面朝 +z。
import * as THREE from "three";
import { createQuality } from "@/lib/three-quality";
import { createToon } from "@/components/cannon/toon";
import { clamp, kit, mix, smooth, toyTrain, tunnel } from "@/components/home/islands/models";
import { CELL, bridge, stream, terraces } from "@/components/home/islands/valley";
import { folk } from "@/components/home/islands/folk";
import { blob, grove } from "@/components/home/islands/look";
import { THEMES } from "@/components/home/islands/themes";
import { STAGE_COLORS } from "@/components/home/stage";

const V3 = THREE.Vector3, DEG = Math.PI / 180, HALF_FOV = Math.tan(13 * DEG);
/** 地景縮到跟首頁同一個比例：一格 3.5、人 3.2 高、樹 4–6 高 */
export const SCALE = 0.7;
const FAR = new V3(1e4, 0, 0);
/** 夏天是模型原本的顏色，城堡用城堡戰的石牆 */
const TEAMS = {
  red: { stone: "#efd3a3", stoneTop: "#f9e3c3", roof: "#e2583a", roofTop: "#ef7352", flag: "#e2583a" },
  blue: { stone: "#dfe3ea", stoneTop: "#f3f5f9", roof: "#4a86c9", roofTop: "#6ba0da", flag: "#4a86c9" },
};
const EDGES = /** @type {const} */ (["top", "right", "bottom", "left"]);

/** 貼圖片的材質：跟旁邊的平塗一樣吃影子，不吃光。有透明邊的圖直接鏤空 */
function pictures(shade) {
  const shadow = { value: new V3(...shade) };
  return (map) => {
    map.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.ShaderMaterial({
      lights: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, {}]),
      vertexShader: `
        #include <common>
        #include <shadowmap_pars_vertex>
        varying vec2 vUv2;
        void main(){
          vUv2 = uv;
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vec3 transformedNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
          #include <shadowmap_vertex>
        }`,
      fragmentShader: `
        #include <common>
        #include <packing>
        #include <lights_pars_begin>
        #include <shadowmap_pars_fragment>
        #include <shadowmask_pars_fragment>
        uniform sampler2D uMap; uniform vec3 uShadow; varying vec2 vUv2;
        void main(){
          vec4 c = texture2D(uMap, vUv2);
          if (c.a < 0.5) discard;
          gl_FragColor = vec4(mix(c.rgb * uShadow, c.rgb, getShadowMask()), 1.0);
          #include <colorspace_fragment>
        }`,
    });
    m.uniforms.uMap = { value: map }; m.uniforms.uShadow = shadow;
    return m;
  };
}

/** 主角四周的地景。單位是格；中間 x −3.5..5、z −3..5 留給主角，flip 左右對調 */
function landscape(K, land, { flip = false, rail = true, theme }) {
  const root = new THREE.Group(); land.add(root);
  const terrace = terraces(K, root, SCALE), side = flip ? -1 : 1;
  const hill = (x, z, w, d, bottom, top, r = 2.8) => terrace(flip ? -x - w : x, z, w, d, bottom, top, r);
  const at = (x) => x * side * CELL;
  const RIVER = -4.5, TRACK = -4.5;
  hill(-4, -11, 26, 17, -14, 0, 3.5); hill(-24, -11, 19, 17, -14, 0, 3.5);
  const water = stream(K, root, { x: at(RIVER), north: -11 * CELL, south: 6 * CELL, fall: 14 });
  // 主角背後的梯田，兩側高、中間低，主角的輪廓才乾淨
  hill(-3, -10.5, 8, 4.5, 0, 2.6, 3); hill(-2, -10.5, 4, 2.6, 2.6, 5, 2.6);
  hill(5.4, -10.5, 9, 4.6, 0, 3.6, 3); hill(7.4, -10.5, 6, 3, 3.6, 7, 2.8); hill(9, -10.5, 3, 1.7, 7, 10, 2.4);
  hill(-13, -10.5, 7.6, 4.4, 0, 3.4, 3); hill(-12, -10.5, 4.4, 2.8, 3.4, 6.6, 2.8);
  hill(7.6, 1.4, 5, 4, 0, 1.8, 2.6); hill(-10.6, 2, 4.4, 3.4, 0, 1.8, 2.6);
  for (const [x, z, s, y = 0] of [
    [-2.2, -7.4, 1.8, 2.6], [-1, -9, 2.2, 5], [.9, -9.2, 1.7, 5], [3.4, -7.6, 2.1, 2.6], [4.2, -9, 1.6, 2.6],
    [6.2, -7, 1.9, 3.6], [8.3, -8.4, 2.2, 7], [10.4, -9.6, 2, 10], [12.4, -8.6, 1.8, 7], [13.4, -6.8, 2, 3.6],
    [-6.5, -7, 1.8, 3.4], [-8.4, -8.6, 2.1, 6.6], [-10.6, -9, 1.8, 6.6], [-12.2, -7, 2, 3.4],
    [6.4, -2.2, 1.9], [8.6, -1.2, 1.5], [11.6, 2.4, 2.1, 1.8], [10.2, 4.4, 1.5, 1.8], [13.4, -1.4, 2],
    [-6.2, -1.6, 1.9], [-8.6, .6, 1.6], [-9.6, 3.2, 2.1, 1.8], [-7.4, 4.6, 1.5, 1.8], [-11.6, -1, 2], [-14, 2, 2.1], [16, 2, 2.1], [18, -3, 1.8],
  ]) K.pine(root, at(x), z * CELL, s, y);
  for (const [x, z, s, y = 0] of [
    [-3.2, -3.1, 1.3], [1.9, -7, 1.2, 2.6], [5.8, -2.8, 1.5], [7.2, -.2, 1.1], [8.4, 4.8, 1.3, 1.8], [12.2, 4.6, 1.1, 1.8],
    [-5.8, 1.6, 1.4], [-7.4, -2.8, 1.6], [-6.4, 5.4, 1.2], [-11, 5, 1.5, 1.8], [6.2, 5.4, 1.4], [-3.1, 5.3, 1.1], [9.6, -7.2, 1.4, 3.6],
  ]) K.rock(root, at(x), z * CELL, s, y);
  // 貼地的草斑與沙地，打破棋盤格
  const flat = [blob(1, 2, .07).scale(1, .02, 1), blob(4, 2, .07).scale(1, .02, 1)], { sand, moss } = theme.ground;
  for (const [x, z, w, d, c, y = 0] of [
    [6.6, 1, 3.4, 2, moss], [-6.8, 2.6, 2.4, 3.6, sand], [-7, -1.8, 3.6, 1.8, moss], [7.6, -1.8, 5, 1.8, sand], [-3, 2.6, 1.6, 3.4, moss],
    [1.4, -7.6, 3.6, 1.6, moss, 2.6], [8.6, -6.8, 4.6, 1.4, moss, 3.6], [-10, -6.8, 4, 1.2, moss, 3.4], [10, 3, 2.6, 2, moss, 1.8],
  ]) {
    const o = K.mesh(flat[w > 3 ? 0 : 1], K.m(c, { top: c, right: c }), root, at(x), y + .02, z * CELL);
    o.scale.set(w * 2.2, 1, d * 1.9); o.castShadow = false;
  }
  if (rail) {
    // 首頁那條鐵軌從主角後面經過，過溪的木橋、山洞與停著的火車都是同一套
    const z = TRACK * CELL, x0 = -24 * CELL, x1 = 22 * CELL;
    for (let x = x0 + .8; x < x1; x += CELL / 3) K.box(.56, .22, 4.35, "#a8744c", root, x, .11, z);
    for (const s of [-1, 1]) K.box(x1 - x0, .28, .34, "#3b4560", root, (x0 + x1) / 2, .36, z + s * 1.68);
    bridge(K, root, at(RIVER), z);
    const hole = tunnel(K, root); hole.scale.setScalar(5.6); hole.position.set(at(-9.6), 0, z);
    const cars = new THREE.Group(); cars.position.set(at(6.8), .5 - .14 * 5.6, z); cars.scale.setScalar(5.6); cars.rotation.y = flip ? Math.PI : 0; root.add(cars);
    toyTrain(K, cars).forEach((car, i) => { car.position.x = -i * 1.02; });
  }
  K.bake(root, water.lines.map((l) => l.line));
  return { flow: water.flow };
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ place: (ctx: any) => any, theme: import("@/components/home/theme").ThemeKey, still: boolean, onLost: () => void }} options
 *   place 回傳 { shots, moving?, set?, tick?, spots?, cheer?, dispose?, land? }；land 給 false 就自己鋪地，給 { flip, rail } 調整
 */
export function createWorld(canvas, { place: build, theme: key, still, onLost }) {
  const theme = THEMES[key];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(STAGE_COLORS[0]);
  const cam = new THREE.PerspectiveCamera(26, 1, 4, 900);
  // 方向光只拿來投影子，明暗由三色平塗決定
  const sun = new THREE.DirectionalLight("#ffffff", 1); scene.add(sun, sun.target);
  sun.position.set(-26, 46, 30).multiplyScalar(2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 40, bottom: -34, near: 20, far: 220 });
  const quality = createQuality(renderer, { cap: 1.75, lights: [sun], scene });

  let dirty = true, dead = false;
  const redraw = () => { dirty = true; };
  const shade = theme.shade, toon = createToon({ shade }); toon.sideRight.value.set(0.92, 0, -0.39);
  const K = kit(toon, { low: true, palette: theme.palette }), P = kit(toon, { low: true });
  grove(K, theme.trees, theme.trunk);
  const land = new THREE.Group(); land.scale.setScalar(SCALE); scene.add(land);
  const g = new THREE.Group(); scene.add(g);
  // 羊與人的位置一律用 g 的座標，這裡換成地景的單位
  const crowd = folk(K, land), into = (at) => at.map((v) => v / SCALE), walk = (o) => (o?.to ? { ...o, to: new V3(...into(o.to)) } : o);
  const F = {
    sheep: (at, turn, o) => crowd.sheep(into(at), turn, walk(o)),
    person: (at, turn, o) => crowd.person(into(at), turn, walk(o)),
    duck: (at, turn, size) => crowd.duck(into(at), turn, size),
  };
  const place = build({ K, P, g, F, theme: { ...theme, key, teams: { ...TEAMS, ...theme.teams } }, still, redraw, picture: pictures(shade), scene, cam });
  K.bake(g, place.moving ?? []);
  const ground = place.land === false ? null : landscape(K, land, { theme, ...place.land });
  const people = crowd.build();

  let width = 0, height = 0, free = { top: 0, right: 0, bottom: 0, left: 0 };
  let shot = "", from = null, flyAt = 0, flyMs = 0, pose = null, alive = 0, awake = 0;
  const tags = /** @type {Map<string, HTMLElement>} */ (new Map()), corner = new V3();

  function goal(t) {
    const s = place.shots[shot], fw = Math.max(80, width - free.left - free.right), fh = Math.max(80, height - free.top - free.bottom);
    const { w, h, el } = { ...s, ...(fh > fw && s.tall) };
    return {
      f: new V3(...s.f), el: el * DEG, az: ((s.az ?? 0) + (still ? 0 : Math.sin(t * 0.2) * (s.sway ?? 0))) * DEG,
      d: Math.max((h * height) / fh, (w * height) / fw) / 2 / HALF_FOV,
      ox: (free.right - free.left) / 2 / width, oy: (free.bottom - free.top) / 2 / height,
    };
  }
  const blend = (a, b, k) => ({ f: a.f.clone().lerp(b.f, k), az: mix(a.az, b.az, k), el: mix(a.el, b.el, k), d: Math.exp(mix(Math.log(a.d), Math.log(b.d), k)), ox: mix(a.ox, b.ox, k), oy: mix(a.oy, b.oy, k) });
  function fly(ms) { from = pose; flyAt = performance.now(); flyMs = still || !pose ? 0 : ms; dirty = true; }

  /** 點得到的東西投影成畫面上的框，交給疊在上面的真按鈕 */
  function placeTags() {
    if (!tags.size || !place.spots) return;
    const boxes = new Map(place.spots().map((s) => [s.key, s.box]));
    for (const [key, el] of tags) {
      const box = boxes.get(key);
      el.style.visibility = box ? "" : "hidden";
      if (!box) continue;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(cam);
        const x = ((corner.x + 1) * width) / 2, y = ((1 - corner.y) * height) / 2;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      Object.assign(el.style, { transform: `translate(${x0}px,${y0}px)`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
    }
  }

  function render(now, dt) {
    const t = now / 1000, s = place.shots[shot]; let busy = dirty; dirty = false;
    if (place.tick?.(t, dt)) busy = true;
    // 設定頁羊和人一直在動；練習時停下來不搶題目的注意力，答對了才一起歡呼
    if (!still && (s.sway || now < awake)) { alive += dt; people.tick(alive, dt, FAR); ground?.flow(alive); busy = true; }
    const to = goal(t), f = flyMs ? clamp((now - flyAt) / flyMs) : 1;
    if (f < 1 || (s.sway && !still)) busy = true;
    if (!busy) return;
    pose = f < 1 && from ? blend(from, to, smooth(f)) : to;
    cam.position.set(Math.cos(pose.el) * Math.sin(pose.az), Math.sin(pose.el), Math.cos(pose.el) * Math.cos(pose.az)).multiplyScalar(pose.d).add(pose.f);
    cam.lookAt(pose.f); cam.aspect = width / height;
    cam.setViewOffset(width, height, pose.ox * width, pose.oy * height, width, height); cam.updateMatrixWorld();
    placeTags();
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

  return {
    /** insets 是畫布四邊被頂列、設定卡、題目框蓋住多少 */
    resize(w, h, insets) {
      const sized = w !== width || h !== height, moved = EDGES.some((e) => insets[e] !== free[e]), hidden = width < 2;
      width = w; height = h; free = { ...insets };
      if (w < 2 || h < 2) return;
      if (hidden) pose = null; // 手機的設定頁看不到場景，露出來時鏡頭直接就位
      if (sized) { quality.size(w, h); dirty = true; }
      if (moved) fly(700);
      // 改大小會清空畫布，當場補畫才不會閃一格
      if (sized && shot) render(performance.now(), 0);
    },
    show(next) { if (next !== shot) { shot = next; fly(1100); } },
    set(state) { place.set?.(state); dirty = true; },
    cheer() { if (still) return; awake = performance.now() + 2600; people.cheer(); place.cheer?.(); },
    tag(k, el) { if (el) tags.set(k, el); else tags.delete(k); dirty = true; },
    dispose() {
      dead = true; quality.dispose(); cancelAnimationFrame(raf); canvas.removeEventListener("webglcontextlost", lost); place.dispose?.();
      scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { m.uniforms?.uMap?.value.dispose(); m.map?.dispose(); m.dispose(); } });
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
