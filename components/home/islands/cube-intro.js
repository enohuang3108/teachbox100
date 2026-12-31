// 開場方塊：在字的基線上彈跳，每次落地換成大富翁島的紅黃藍綠之一、噴一圈同色水花。
// 首頁 3D 好了以後至少跳滿兩下，在下一次落地停住，水平滑進最後一個 0 的位置，字從左到右浮現。
// 材質是遊戲場景共用的三色平塗（cannon/toon.js）。原型與錄影在 scratchpad，節奏改這裡就好
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createToon } from "@/components/cannon/toon";

const COLORS = ["#cb2108", "#f8b003", "#02569b", "#2c7a4b"];
const RIGHT = { "#2c7a4b": "#1f6039", "#02569b": "#014a86" }; // 深色自動調暗會變全黑，暗面直接給色
const BEAT = 0.72, MIN_BEATS = 2, APEX = 2.1, SIZE = 1.3;
const END_MS = 1600; // 最後落地到字全部浮現、停一下

const sm = (x) => ((x = Math.min(1, Math.max(0, x))), x * x * (3 - 2 * x));
const easeOut = (x) => 1 - (1 - x) * (1 - x);
const mix = (a, b, k) => a + (b - a) * k;

/**
 * @param {HTMLElement} intro CubeIntro 的外框
 * @param {Promise<unknown>} loaded 首頁 3D 好了（或不等了）
 * @param {AbortSignal} signal
 * @returns {Promise<() => void>} 方塊停進 0、字都出來了；回傳收掉畫布的函式
 */
export async function playCube(intro, loaded, signal) {
  const word = /** @type {HTMLElement} */ (intro.querySelector(".cube-word"));
  const spans = /** @type {HTMLElement[]} */ ([...word.querySelectorAll("span:not([data-slot])")]);
  const slot = /** @type {HTMLElement} */ (word.querySelector("[data-slot]"));
  const font = getComputedStyle(word).fontFamily;
  await document.fonts.load(`100px ${font}`);
  signal.throwIfAborted();

  // ponytail: 版面只在開始時量一次，播放中轉向或縮放視窗不重算，開場只有幾秒
  const W = intro.clientWidth, H = intro.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W, H, false);
  intro.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(26, W / H, 0.1, 100);
  cam.position.set(0, 0.6, 14);
  cam.lookAt(0, 0.2, 0);
  cam.updateMatrixWorld();
  scene.add(new THREE.HemisphereLight("#ffffff", "#d8d2e6", 2.1));

  const { mat } = createToon();
  const MATS = COLORS.map((c) => mat(c, { noShade: true, right: RIGHT[c] }));
  const cube = new THREE.Mesh(new RoundedBoxGeometry(SIZE, SIZE, SIZE, 4, 0.17), MATS[0]);
  const REST = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, -0.62, 0));
  const ROLL = new THREE.Vector3(1, 0, 0); // 每一跳都繞方塊自己的同一根軸往前翻
  const spin = new THREE.Group();
  spin.add(cube);
  spin.quaternion.copy(REST);
  spin.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(spin);
  spin.position.y = -box.min.y;
  const pivot = new THREE.Group(); // 落地點，壓扁以這裡為底
  pivot.add(spin);
  scene.add(pivot);

  // 方塊跟字的大寫一樣高，落在最後一格的基線上
  const mark = document.createElement("i");
  mark.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
  slot.append(mark);
  const baseline = mark.getBoundingClientRect().top - intro.getBoundingClientRect().top;
  const slotBox = slot.getBoundingClientRect(), introBox = intro.getBoundingClientRect();
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.font = `${getComputedStyle(word).fontSize} ${font}`;
  const cap = ctx.measureText("0").actualBoundingBoxAscent;
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const toWorld = (px, py) => {
    ray.setFromCamera(new THREE.Vector2((px / W) * 2 - 1, -((py / H) * 2 - 1)), cam);
    return ray.ray.intersectPlane(plane, new THREE.Vector3());
  };
  const end = toWorld(slotBox.left - introBox.left + slotBox.width / 2, baseline);
  const S = ((toWorld(0, baseline - cap).y - end.y) / box.getSize(new THREE.Vector3()).y) * 1.1;
  const G0 = end.y, JUMP = APEX * S * 1.3;

  const flat = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 48), flat(0x5a4630, 0.1));
  scene.add(shadow);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const drops = Array.from({ length: 5 }, () => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 32), flat(0xffffff));
    scene.add(m);
    return m;
  });
  const bits = drops.slice(0, 3).map(() => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24), flat(0xffffff));
    scene.add(m);
    return m;
  });
  // 每顆各有落點：近的噴高、遠的噴低，大顆在內、小顆在外，不會黏成一團
  const SPRAY = COLORS.map(() =>
    drops.map((_, i) => ({ dir: (i % 2 ? 1 : -1) * ([0.55, 0.7, 1.05, 1.2, 1.5][i] + rnd() * 0.12), up: [2.3, 2.0, 1.6, 1.45, 1.15][i] + rnd() * 0.2, r: [0.19, 0.16, 0.12, 0.09, 0.065][i] })),
  );

  const q = new THREE.Quaternion(), still = new THREE.Quaternion();
  function bounce(t) {
    const n = Math.floor(t / BEAT), p = t / BEAT - n;
    const air = 4 * p * (1 - p);
    const squash = Math.max(Math.max(0, 1 - p / 0.1), Math.max(0, (p - 0.94) / 0.06));
    const stretch = Math.sin(sm((p - 0.08) / 0.3) * Math.PI) * 0.12;
    q.setFromAxisAngle(ROLL, Math.PI * sm(p));
    return { n, p, k: n % COLORS.length, x: 0, y: G0 + air * JUMP, air, sx: 1 + squash * 0.36 - stretch * 0.5, sy: 1 - squash * 0.4 + stretch, roll: q };
  }

  // 收尾：最後一次落地停住，再水平滑到最後一個 0 的位置，字從左到右浮現；最後這次落地不噴水花
  function settle(e, k) {
    const shake = Math.max(0, 1 - e / 0.16) * 0.3 * Math.cos(e * 26);
    const h = (e - 0.3) / 0.75;
    const hk = h <= 0 ? 0 : h >= 1 ? 1 : h < 0.5 ? 4 * h ** 3 : 1 - (-2 * h + 2) ** 3 / 2;
    const move = h > 0 && h < 1 ? Math.sin(h * Math.PI) : 0; // 滑動時橫向拉長一點
    const stop = h >= 1 ? Math.max(0, 1 - (e - 1.05) / 0.2) * Math.sin(Math.min(1, (e - 1.05) / 0.2) * Math.PI * 2) : 0;
    spans.forEach((sp, i) => {
      const a = sm((e - 0.35 - i * 0.06) / 0.3);
      sp.style.opacity = String(a);
      sp.style.transform = `translateY(${(1 - a) * 16}px)`;
    });
    return { n: -1, p: 2, k, x: mix(0, end.x, hk), y: G0, air: 0, sx: 1 + shake + move * 0.1 + stop * 0.06, sy: 1 - shake * 1.1 - move * 0.07 - stop * 0.05, roll: still };
  }

  function draw(st) {
    cube.material = MATS[st.k];
    pivot.position.set(st.x, st.y, 0);
    pivot.scale.set(S * st.sx, S * st.sy, S * st.sx);
    spin.quaternion.copy(REST).multiply(st.roll);
    const sh = 1 - st.air * 0.55;
    shadow.position.set(st.x, G0 - 0.02, -1);
    shadow.scale.set(0.95 * sh * S, 0.12 * sh * S, 1);
    shadow.material.opacity = 0.12 * (0.4 + 0.6 * sh);
    // 水花是方塊剛換上的顏色，跟著方塊等比縮（原型的方塊是 1.22 倍）
    const s1 = st.p / 0.6, K = S / 1.22;
    const at = (d, s) => [st.x + d.dir * 1.5 * K * easeOut(s), G0 + 0.05 * K + d.up * 4 * s * (1 - s) * 0.55 * K];
    const on = s1 < 1 && st.n > 0; // 一開始的紅色還沒落地，不噴
    drops.forEach((m, i) => {
      const d = SPRAY[st.k][i], b = bits[i];
      m.visible = on;
      if (b) b.visible = on && s1 > 0.28;
      if (!on) return;
      const [x, y] = at(d, s1);
      const k2 = 1 - sm((s1 - 0.6) / 0.4); // 最後慢慢縮小，一直是圓的
      const vx = d.dir * 3 * K * (1 - s1), vy = d.up * 2.2 * K * (1 - 2 * s1);
      const stretch = 1 + 0.18 * Math.min(1, Math.hypot(vx, vy) / (3 * K)); // 飛快時沿方向微微拉長
      m.position.set(x, y, -0.6);
      m.scale.set(d.r * K * k2 * stretch, d.r * K * k2 / stretch, 1);
      m.rotation.z = Math.atan2(vy, vx);
      m.material.color.set(COLORS[st.k]);
      if (!b?.visible) return;
      // 大顆的飛到一半甩出一顆小的：從它身上分開、落在後面越拉越遠
      const w = s1 - 0.28, [bx, by] = at(d, 0.28 + w * 0.5), br = d.r * K * 0.45 * (1 - sm((s1 - 0.7) / 0.3));
      b.position.set(bx, by - 0.35 * K * w, -0.61);
      b.scale.set(br, br, 1);
      b.material.color.set(COLORS[st.k]);
    });
    renderer.render(scene, cam);
  }

  const dispose = () => {
    renderer.setAnimationLoop(null);
    scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
    renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
  };
  let ready = false, lastBeat = Infinity;
  loaded.then(() => { ready = true; });
  renderer.compile(scene, cam); // 先編好材質，第一格才不會卡住
  let t0 = 0;
  try {
    await new Promise((done, fail) => {
      signal.addEventListener("abort", () => fail(signal.reason), { once: true });
      renderer.setAnimationLoop((now) => {
        t0 ||= now; // 從畫出第一格開始算，不然一出現就已經在半空中、帶著水花
        const t = (now - t0) / 1000;
        // 好了就在下一次落地停：至少跳滿兩下，正在空中的這一跳要跳完
        if (ready && lastBeat === Infinity) lastBeat = Math.max(MIN_BEATS, Math.ceil(t / BEAT));
        const e = t - lastBeat * BEAT;
        if (e < 0) return draw(bounce(t));
        draw(settle(e, lastBeat % COLORS.length));
        if (e * 1000 >= END_MS) done(undefined);
      });
    });
  } catch (error) {
    dispose();
    throw error;
  }
  renderer.setAnimationLoop(null); // 停在最後一格，淡出時一起走
  return dispose;
}
