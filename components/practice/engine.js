// 教學單元的場景（scene.js）用 three.js 畫：開發用的 /three/<單元>，跟自己引擎的那一份（components/practice-lite/）對照用。
import * as THREE from "three";
import { STAGE_COLORS } from "@/components/home/stage";
import { createQuality } from "@/lib/three-quality";
import { SUN, createScene } from "./scene";

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ place: (ctx: any) => any, theme: import("@/components/home/theme-key").ThemeKey, still: boolean, onSpots: (list: import("./Spots").SpotList) => void, onLost: () => void }} options
 */
export function createWorld(canvas, { place, theme, still, onSpots, onLost }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const world = createScene({ place, theme, still }), { scene, cam } = world;
  scene.background = new THREE.Color(STAGE_COLORS[0]);
  // 方向光只拿來投影子，明暗由三色平塗決定
  const sun = new THREE.DirectionalLight("#ffffff", 1); scene.add(sun, sun.target);
  sun.position.set(...SUN.at); sun.castShadow = true; sun.shadow.mapSize.set(SUN.map, SUN.map); sun.shadow.bias = SUN.bias; sun.shadow.normalBias = SUN.normalBias;
  const { left, right, top, bottom, near, far } = SUN; Object.assign(sun.shadow.camera, { left, right, top, bottom, near, far });
  const quality = createQuality(renderer, { cap: 1.75, lights: [sun], scene });
  let dead = false, sent = "";

  /** 點得到的東西投影成畫面上的框，交給疊在上面的真按鈕 */
  function tell() {
    const list = world.spots(), key = JSON.stringify(list);
    if (key !== sent) { sent = key; onSpots(list); }
  }
  function render(now, dt) { if (world.step(now, dt)) { tell(); renderer.render(scene, cam); } }

  let last = performance.now(), raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.033, Math.max(0, (now - last) / 1000)); last = now;
    if (quality.frame(now)) world.wake();
    render(now, dt);
  }
  raf = requestAnimationFrame(frame);
  const lost = (e) => { e.preventDefault(); if (!dead) onLost(); };
  canvas.addEventListener("webglcontextlost", lost);

  return {
    resize(w, h, insets) {
      if (!world.resize(w, h, insets)) return;
      quality.size(w, h);
      // 改大小會清空畫布，當場補畫才不會閃一格
      render(performance.now(), 0);
    },
    show: world.show, set: world.set, cheer: world.cheer,
    call: world.call,
    dispose() {
      dead = true; quality.dispose(); cancelAnimationFrame(raf); canvas.removeEventListener("webglcontextlost", lost); world.dispose();
      scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { m.uniforms?.uMap?.value.dispose(); m.map?.dispose(); m.dispose(); } });
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
