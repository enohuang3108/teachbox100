// 接答案的三種試玩場景：果園接果子、水上站浮台、賽跑衝門。共用同一組指令，規則與計時在 CatchTry.tsx。
//   ask(sides)        換一題；sides[i] 是這一隊由左到右的選項文字
//   move(side, lane)  角色跑到第幾格
//   progress(k)       0 剛出題，1 答案落地
//   reveal(answers, picks)  公布；picks[i] 是 -1 表示沒選
import * as THREE from "three";
import { blob } from "@/components/home/islands/look";
import { SCALE } from "@/components/practice/scene";
import { CANVAS_FAMILY, loadCanvasFont } from "@/lib/canvas-font";

const RED = "#e2583a", BLUE = "#4a86c9", CREAM = "#fff3dc", WOOD = "#c58a5f", TIMBER = "#a8744c", GOLD = "#f2c14e", LEAF = "#4ea381", PAPER = "#fffaf0", INK = "#020d15";
/** 四個位置的顏色，下面的答案按鈕也用這四色的點 */
export const LANE_COLORS = ["#e2583a", "#f2a52e", "#57ad7b", "#a77bc9"];
const TEAM = [{ color: RED, soft: "#ef8b73", softer: "#f4a08b" }, { color: BLUE, soft: "#8cb4de", softer: "#a3c4e6" }];
const LOOK = [{ coat: RED, scarf: CREAM, skin: "#e2aa84", cap: "#3b4560" }, { coat: BLUE, scarf: GOLD, skin: "#a66f4c", cap: RED }];
const FRONT = -Math.PI / 2, clamp = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, k) => a + (b - a) * k, smooth = (k) => ((k = clamp(k)), k * k * (3 - 2 * k));

/** 依寬度斷行：中文逐字、英文逐詞 */
function wrap(c, text, max) {
  const rows = []; let row = "";
  for (const part of text.match(/[!-~]+ ?|./gu) ?? []) {
    if (row && c.measureText((row + part).trimEnd()).width > max) { rows.push(row.trimEnd()); row = part; } else row += part;
  }
  return [...rows, row.trimEnd()];
}

/** 一塊透明底的字，自動挑放得下的最大字級 */
function label(text, w, h, redraw) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 384, height: Math.round((384 * h) / w) }), c = canvas.getContext("2d");
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  mesh.renderOrder = 5;
  const draw = () => {
    const W = canvas.width, H = canvas.height; let size = Math.min(H * 0.92, W), rows = [];
    for (; size > 20; size *= 0.94) {
      c.font = `900 ${size}px ${CANVAS_FAMILY}`; rows = wrap(c, text, W * 0.98);
      if (rows.length * size * 1.08 <= H && rows.every((r) => c.measureText(r).width <= W)) break;
    }
    c.clearRect(0, 0, W, H); c.fillStyle = INK; c.textAlign = "center"; c.textBaseline = "middle";
    rows.forEach((r, i) => c.fillText(r, W / 2, H / 2 + (i - (rows.length - 1) / 2) * size * 1.08 + size * 0.04));
    map.needsUpdate = true; redraw();
  };
  draw(); loadCanvasFont("900 60px", text).then(draw, () => {});
  return mesh;
}

/** @param {"fruit" | "float" | "gates"} kind @param {boolean} pk */
export const catchPlace = (kind, pk) => ({ K, g, F, redraw }) => {
  const teams = pk ? [0, 1] : [0], W = pk ? 13.2 : 16.8, center = (s) => (pk ? (s ? 8.2 : -8.2) : 0);
  const xOf = (s, i, n) => center(s) + (i - (n - 1) / 2) * (W / n);
  const live = new THREE.Group(), fast = new THREE.Group(); g.add(live, fast);
  const START = { fruit: [0.25, 0.6], float: [0.35, -3.3], gates: [0.25, 5.4] }[kind];
  const PADZ = 2.4, GATE0 = -9, GATE1 = 3;
  let items = [], k = 0, out = null, clock = 0;

  const actors = teams.map((s) => {
    const size = pk ? 1 : 1.2, at = [center(s), START[0], START[1]];
    const who = kind === "gates" ? F.animal(s ? "bear" : "fox", at, Math.PI / 2, { size: s ? 0.72 : 1.05 }) : F.person(at, FRONT, { ...LOOK[s], pose: "up", size });
    const a = { root: who.root, base: who.root.scale.x, at: new THREE.Vector3(...at), from: new THREE.Vector3(...at), to: new THREE.Vector3(...at), go: 1, lift: 0, squash: 1, basket: null };
    if (kind === "fruit") {
      const b = new THREE.Group(); live.parent.add(b); b.scale.setScalar(pk ? 1 : 1.15); a.basket = b;
      const cup = K.mesh(new THREE.CylinderGeometry(1.35, 1, 1.05, 24, 1), K.m(WOOD, { top: "#7d5334" }), b, 0, 0.52, 0); cup.castShadow = true;
      K.mesh(new THREE.TorusGeometry(1.35, 0.16, 10, 32).rotateX(Math.PI / 2), K.m(TEAM[s].color), b, 0, 1.05, 0);
      K.mesh(new THREE.TorusGeometry(1.16, 0.1, 8, 32).rotateX(Math.PI / 2), K.m(TIMBER), b, 0, 0.45, 0);
    }
    return a;
  });
  const jump = (a, x, y, z) => { a.from.copy(a.at); a.to.set(x, y, z); a.go = 0; };

  // 不會動的佈景
  for (const s of teams) {
    const cx = center(s), t = TEAM[s];
    if (kind === "fruit") {
      for (const d of [-1, 1]) K.cyl(0.34, 0.42, 11.4, TIMBER, g, cx + d * (W / 2 + 0.55), 5.7, -2.4, 14);
      K.rbox(W + 2, 0.5, 0.7, 0.2, TIMBER, g, cx, 11.2, -2.4);
      for (let i = 0; i < 7; i++) K.mesh(blob(1 + (i % 3) * 3), K.m(i % 2 ? LEAF : "#5fb08c", { top: i % 2 ? "#69bb93" : "#7cc6a3" }), g, cx + (i - 3) * (W / 6.1), 12.3 + (i % 2) * 0.5, -2.9).scale.set(W / 7, 1.5, 1.7);
    }
    if (kind === "gates") {
      K.rbox(W + 0.8, 0.2, 24, 0.1, t.color, g, cx, 0.08, 2.5).castShadow = false;
      K.rbox(W, 0.1, 23.4, 0.03, t.soft, g, cx, 0.18, 2.5).castShadow = false;
      for (const d of [-1, 1]) for (let i = 0; i < 6; i++) K.rbox(0.16, 0.06, 1.7, 0.03, PAPER, fast, cx + d * (W / 2 - 0.4), 0.26, -9 + i * 4).castShadow = false;
    }
  }
  if (kind === "float") {
    const wide = pk ? 32 : 21;
    K.mesh(K.slab(wide, 10.4, 0.3, 2), K.m("#6cb8cf", { top: "#7cc7da" }), g, 0, -0.16, 2.2).castShadow = false;
    K.rbox(wide + 0.6, 0.5, 1.8, 0.2, "#efd3a3", g, 0, 0.1, -3.6); K.rbox(wide + 0.6, 0.5, 0.9, 0.2, "#efd3a3", g, 0, 0.1, 7.6);
    if (pk) K.rbox(0.5, 0.3, 9.8, 0.1, CREAM, g, 0, 0.1, 2.2);
  }

  const own = (o) => { o.userData.own = true; return o; };
  function clear() {
    live.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); if (o.material.map) { o.material.map.dispose(); o.material.dispose(); } });
    live.clear(); items = [];
  }

  function build(s, i, n, text) {
    const lane = W / n, x = xOf(s, i, n), o = new THREE.Group(), color = LANE_COLORS[i], long = text.length > 2; live.add(o);
    const it = { s, i, o, x, plate: null, door: null }; items.push(it);
    if (kind === "fruit") {
      const t = TEAM[s], mat = (w, h, d, c, y) => { K.rbox(w, h, d, h * 0.4, c, live, x, y, 0.6).castShadow = false; };
      mat(lane - 0.3, 0.22, 4.2, t.color, 0.11); mat(lane - 0.8, 0.08, 3.7, t.soft, 0.24);
      const R = Math.min(lane * 0.42, pk ? 1.38 : 1.7);
      K.mesh(new THREE.SphereGeometry(R, 32, 22).scale(1.04, 0.96, 1), K.m(color, { noShade: true }), o);
      K.cyl(0.1, 0.13, 0.7, "#6a4a30", o, 0.05, R + 0.15, 0, 8).rotation.z = -0.2;
      K.mesh(new THREE.SphereGeometry(0.42, 14, 8).scale(1, 0.25, 0.5), K.m(LEAF), o, 0.5, R + 0.3, 0).rotation.z = 0.4;
      // 一兩個字寫在果子上，長的掛一塊牌子
      const p = new THREE.Group(); p.position.z = R * 0.96; o.add(p); it.plate = p; it.R = R;
      const w = long ? Math.min(lane - 0.2, 5.4) : R * 1.5, h = long ? 1.75 : R * 1.5;
      if (long) K.rbox(w, h, 0.14, 0.06, PAPER, p, 0, 0, 0).castShadow = false;
      else K.mesh(new THREE.CylinderGeometry(R * 0.76, R * 0.76, 0.1, 36).rotateX(Math.PI / 2), K.m(PAPER, { top: PAPER, noShade: true }), p).castShadow = false;
      const word = label(text, long ? w - 0.25 : R * 1.3, long ? h - 0.2 : R * 1.3, redraw); word.position.z = 0.12; p.add(own(word));
    }
    if (kind === "float") {
      const rx = Math.min(lane * 0.47, 2.6), rz = 1.68;
      const disc = (r, y, h, c) => K.mesh(new THREE.CylinderGeometry(1, 1.04, h, 40).scale(rx * r, 1, rz * r), K.m(c), o, 0, y, 0);
      disc(1, 0, 0.7, color); disc(0.88, 0.38, 0.12, PAPER);
      const word = label(text, rx * (long ? 1.42 : 1.3), rz * (long ? 1.05 : 1.5), redraw); word.rotation.x = -Math.PI / 2; word.position.set(0, 0.46, 0.2); o.add(word); it.plate = word;
      K.mesh(new THREE.TorusGeometry(1, 0.03, 6, 40).rotateX(Math.PI / 2).scale(rx * 1.16, 1, rz * 1.16), K.m("#dff3f5", { top: "#dff3f5" }), live, x, 0.17, PADZ).castShadow = false;
    }
    if (kind === "gates") {
      for (const d of [-1, 1]) K.rbox(0.34, 5.2, 0.5, 0.1, TIMBER, o, d * (lane / 2 - 0.25), 2.6, 0);
      const p = new THREE.Group(); p.position.set(0, 5.2, 0); o.add(p); it.plate = p;
      K.rbox(lane - 0.1, 2.9, 0.5, 0.2, color, p, 0, 0, 0); K.rbox(lane - 0.5, 2.5, 0.12, 0.05, PAPER, p, 0, 0, 0.28);
      const word = label(text, lane - 0.65, 2.3, redraw); word.position.z = 0.4; p.add(word);
      it.door = K.rbox(lane - 0.8, 2.6, 0.2, 0.08, CREAM, o, 0, 1.5, -0.1);
    }
  }

  function place(dt) {
    const e = out ? clock - out.at : 0;
    for (const it of items) {
      const { o, s, i } = it, right = out && i === out.answers[s], picked = out && i === out.picks[s];
      const glow = right ? 1 + 0.12 * Math.abs(Math.sin(e * 5)) * (e < 1.8 ? 1 : 0) : 1;
      o.position.x = it.x;
      if (kind === "fruit") {
        const catchY = pk ? 4.9 : 5.7; let y = mix(pk ? 9.2 : 8.9, catchY, k), z = 0.6, size = 1, tilt = 0;
        if (picked && right) { y = mix(catchY, pk ? 4.5 : 5.3, smooth(e / 0.18)) + actors[s].lift; size = mix(1, 0.86, smooth(e / 0.2)); }
        else if (picked) { const u = clamp(e / 0.8); y = mix(catchY, it.R, u) + Math.sin(u * Math.PI) * 1.8; z = 0.6 + u * 2.6; tilt = u * -0.5; }
        else if (out) { const u = clamp(e / 0.35); y = mix(catchY, it.R + 0.25, u * u); z = 0.6 + u * 0.2; if (!right) size = mix(1, 0.72, smooth((e - 0.35) / 0.3)); }
        o.position.y = y; o.position.z = z; o.scale.setScalar(size); o.rotation.z = tilt; it.plate.scale.setScalar(glow);
      }
      if (kind === "float") {
        const wob = 0.03 + k * k * 0.1, ph = clock * (3 + k * 5) + i * 1.7 + s;
        let y = 0.14 + Math.sin(ph) * 0.05, rx = Math.sin(ph) * wob, rz = Math.cos(ph * 0.9) * wob;
        if (right) { y = 0.14 + smooth(e / 0.3) * 0.45; rx *= 0.2; rz *= 0.2; }
        else if (out) { const u = smooth(e / 0.9); y = mix(0.14, -1.3, u); rx = 0.45 * u; rz = (i % 2 ? 0.3 : -0.3) * u; }
        o.position.y = y; o.position.z = PADZ; o.rotation.set(rx, 0, rz); o.scale.setScalar(right ? glow : 1);
      }
      if (kind === "gates") {
        const won = out && out.answers[s] === out.picks[s];
        o.position.z = mix(GATE0, GATE1, k) + (won ? e * 13 : 0);
        o.position.y = won ? -smooth((e - 0.3) / 0.35) * 8.5 : 0;
        it.door.position.y = 1.5 - (right ? smooth(e / 0.18) * 2.9 : 0); it.plate.scale.setScalar(won ? 1 : glow);
      }
    }
    for (const s of teams) {
      const a = actors[s]; a.go = Math.min(1, a.go + dt / 0.26);
      a.at.lerpVectors(a.from, a.to, smooth(a.go));
      const pick = out ? out.picks[s] : -1, good = out && pick === out.answers[s], bad = out && pick >= 0 && !good;
      let lift = Math.sin(a.go * Math.PI) * (a.go < 1 ? (kind === "float" ? 1.5 : 0.5) : 0), squash = 1, dz = 0, dy = 0;
      if (good && e < 1.5) lift += Math.abs(Math.sin(e * 6.3)) * (kind === "gates" ? 0.9 : 0.8);
      if (kind === "gates" && !out) lift += Math.abs(Math.sin(clock * 9 + s)) * 0.28;
      if (kind === "gates" && good) dz = -Math.sin(clamp(e / 1.3) * Math.PI) * 3;
      if (kind === "gates" && bad) { dz = smooth(e / 0.25) * 1.3; squash = mix(1, 0.78, smooth(e / 0.2)); }
      if (kind === "fruit" && bad) squash = mix(1, 0.8, smooth(e / 0.25));
      if (kind === "float" && pick >= 0) dy = good ? smooth(e / 0.3) * 0.45 : mix(0, -2, smooth(e / 0.8)) + Math.sin(clock * 4) * 0.08;
      a.lift = lift;
      a.root.position.set(a.at.x / SCALE, (a.at.y + lift + dy) / SCALE, (a.at.z + dz) / SCALE);
      a.root.scale.set(a.base, a.base * squash, a.base);
      a.basket?.position.set(a.at.x, a.at.y + lift + (pk ? 2.9 : 3.5) * squash, a.at.z + 0.15);
    }
    if (kind === "gates" && !out) { fast.position.z = (fast.position.z + dt * 9) % 4; }
  }

  const wide = { fruit: { f: [0, 6.2, 0], w: pk ? 32 : 22, h: 15.4, el: 9 }, float: { f: [0, 0.6, 1.9], w: pk ? 32.5 : 22, h: 11.5, el: 42 }, gates: { f: [0, 2.2, 0.6], w: pk ? 32 : 22, h: 15, el: 27 } }[kind];
  return {
    // sway 大於 0，人和羊才會一直動
    shots: { play: { ...wide, az: 0, sway: 0.01, tall: { w: pk ? 31 : 18.5, h: wide.h } } },
    land: { rail: false }, moving: [live, fast, ...actors.flatMap((a) => a.basket ?? [])],
    ask(sides) { clear(); k = 0; out = null; sides.forEach((texts, s) => texts.forEach((t, i) => build(s, i, texts.length, t))); for (const s of teams) jump(actors[s], center(s), ...START); place(0); },
    move(s, i, n) { const pad = kind === "float" ? [0.6, PADZ - 0.85] : START; jump(actors[s], xOf(s, i, n), ...pad); },
    progress(v) { k = v; },
    reveal(answers, picks) { k = 1; out = { answers, picks, at: clock }; },
    tick(t, dt) { clock += dt; place(dt); return true; },
    dispose: clear,
  };
};
