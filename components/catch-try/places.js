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

const outQuad = (k) => 1 - (1 - clamp(k)) ** 2, hill = (k) => Math.sin(clamp(k) * Math.PI);
/** 公布後第幾秒見分曉：撞上門、掉進水裡。計分、聲音、按鈕變色都等到這一刻 */
export const IMPACT = { fruit: 0, float: 0.5, gates: 0.6 };
/** 衝門：起跑線、門、鼻子碰到門板時身體的位置 */
const LINE = 6.4, GATE = -2.4, TOUCH = GATE + 1.75;
/** 落水後浮在水面的高度 */
const SWIM = -1.55;

/** 共用的人與動物自己會低頭吃草、揮手；這裡把關節接手過來，換上假的給原本的動作去動 */
function takeOver(who) {
  const own = { body: who.body, neck: who.neck, top: who.top, legs: who.legs, arms: who.arms };
  who.body = new THREE.Object3D(); who.neck = new THREE.Object3D(); if (own.top) who.top = new THREE.Object3D();
  who.legs = []; who.arms = [];
  return { ...own, neckY: own.neck.position.y };
}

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
  const live = new THREE.Group(); g.add(live);
  const START = { fruit: [0.25, 0.6], float: [0.35, -3.3], gates: [0.25, LINE] }[kind];
  const PADZ = 2.4;
  let items = [], k = 0, out = null, clock = 0, asked = 0, last = null;

  const actors = teams.map((s) => {
    const size = pk ? 1 : 1.2, at = [center(s), START[0], START[1]];
    const who = kind === "gates" ? F.animal(s ? "bear" : "fox", at, Math.PI / 2, { size: s ? 0.72 : 1.05 }) : F.person(at, FRONT, { ...LOOK[s], pose: "up", size });
    const a = { root: who.root, base: who.root.scale.x, at: new THREE.Vector3(...at), from: new THREE.Vector3(...at), to: new THREE.Vector3(...at), go: 1, lift: 0, basket: null, who, rig: null, stride: 0 };
    if (kind === "fruit") {
      const b = new THREE.Group(); live.parent.add(b); b.scale.setScalar(pk ? 1 : 1.15); a.basket = b;
      const cup = K.mesh(new THREE.CylinderGeometry(1.35, 1, 1.05, 24, 1), K.m(WOOD, { top: "#7d5334" }), b, 0, 0.52, 0); cup.castShadow = true;
      K.mesh(new THREE.TorusGeometry(1.35, 0.16, 10, 32).rotateX(Math.PI / 2), K.m(TEAM[s].color), b, 0, 1.05, 0);
      K.mesh(new THREE.TorusGeometry(1.16, 0.1, 8, 32).rotateX(Math.PI / 2), K.m(TIMBER), b, 0, 0.45, 0);
    }
    if (kind !== "fruit") {
      // 水花、灰塵、撞暈的星星：平常藏起來
      a.fx = new THREE.Group(); g.add(a.fx);
      const bit = (geo, mat) => { const o = K.mesh(geo, mat, a.fx); o.castShadow = false; o.visible = false; return o; };
      const foam = K.m("#dff3f5", { top: "#dff3f5" }), ball = new THREE.SphereGeometry(0.2, 10, 8);
      a.bits = Array.from({ length: 8 }, () => bit(ball, kind === "float" ? foam : K.m("#f6e6c8")));
      a.rings = kind === "float" ? [0, 1].map(() => bit(new THREE.TorusGeometry(1, 0.05, 6, 40).rotateX(Math.PI / 2), foam)) : [];
      a.stars = kind === "gates" ? [0, 1, 2].map(() => bit(new THREE.OctahedronGeometry(0.36), K.m(GOLD))) : [];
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
      for (const d of [-1, 1]) for (let i = 0; i < 6; i++) K.rbox(0.16, 0.06, 1.7, 0.03, PAPER, g, cx + d * (W / 2 - 0.4), 0.26, -7.5 + i * 4).castShadow = false;
      K.rbox(W - 0.6, 0.06, 0.4, 0.03, PAPER, g, cx, 0.26, LINE - 1.9).castShadow = false;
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
      // 左右兩片，撞開時往後甩
      const half = (lane - 0.84) / 2;
      it.door = [-1, 1].map((d) => { const leaf = new THREE.Group(); leaf.position.set(d * half, 1.55, -0.1); o.add(leaf); K.rbox(half - 0.04, 2.6, 0.2, 0.08, CREAM, leaf, (-d * half) / 2, 0, 0); K.rbox(0.16, 0.5, 0.12, 0.05, GOLD, leaf, -d * (half - 0.3), 0, 0.14); return leaf; });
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
        // 新的浮台從水裡浮上來
        let y = mix(-1.1, 0.14, outQuad((clock - asked - i * 0.05) / 0.4)) + Math.sin(ph) * 0.05, rx = Math.sin(ph) * wob, rz = Math.cos(ph * 0.9) * wob;
        if (right) { const u = smooth(e / 0.3); y += u * 0.45; rx *= 1 - u * 0.8; rz *= 1 - u * 0.8; }
        else if (out) { const tip = hill(e / 0.75), u = smooth((e - 0.15) / 0.55); y = mix(y, -1.6, u); rx = rx * (1 - u) + tip * 0.3; rz = rz * (1 - u) + tip * (s ? 0.28 : -0.28); }
        it.y = y; it.rx = rx; it.rz = rz;
        o.position.y = y; o.position.z = PADZ; o.rotation.set(rx, 0, rz); o.scale.setScalar(right ? glow : 1);
      }
      if (kind === "gates") {
        const won = out && out.answers[s] === out.picks[s], hit = out ? e - IMPACT.gates : -1;
        // 門從地上升起來；衝過去之後整排收下去，才看得到後面慶祝的動物
        o.position.y = mix(-7.5, 0, outQuad((clock - asked - i * 0.05) / 0.45)) - (won ? smooth((hit - 0.4) / 0.4) * 8 : 0);
        o.position.z = GATE;
        o.rotation.x = picked && !right && hit > 0 ? -0.16 * Math.exp(-hit * 5) * Math.cos(hit * 22) : 0;
        // 選對的門被撞開；沒人選的正解慢一拍自己打開
        const open = !right ? 0 : picked ? outQuad((hit + 0.06) / 0.14) : smooth((hit - 0.35) / 0.3);
        it.door.forEach((leaf, d) => { leaf.rotation.y = (d ? -1 : 1) * open * 1.75; });
        it.plate.scale.setScalar(won || hit < 0 ? 1 : glow);
      }
    }
    for (const s of teams) {
      const a = actors[s]; a.go = Math.min(1, a.go + dt / (kind === "fruit" ? 0.26 : 0.36));
      a.at.lerpVectors(a.from, a.to, smooth(a.go));
      const pick = out ? out.picks[s] : -1, good = out !== null && pick === out.answers[s], bad = out !== null && pick >= 0 && !good;
      if (kind === "fruit") { poseFruit(a, e, good, bad); continue; }
      a.rig ??= takeOver(a.who);
      (kind === "gates" ? poseRunner : posePerson)(a, s, e, dt, good, bad);
    }
  }

  const put = (a, x, y, z) => a.root.position.set(x / SCALE, y / SCALE, z / SCALE);

  function poseFruit(a, e, good, bad) {
    let lift = a.go < 1 ? hill(a.go) * 0.5 : 0; const squash = bad ? mix(1, 0.8, smooth(e / 0.25)) : 1;
    if (good && e < 1.5) lift += Math.abs(Math.sin(e * 6.3)) * 0.8;
    a.lift = lift; put(a, a.at.x, a.at.y + lift, a.at.z); a.root.scale.set(a.base, a.base * squash, a.base);
    a.basket.position.set(a.at.x, a.at.y + lift + (pk ? 2.9 : 3.5) * squash, a.at.z + 0.15);
  }

  /** 往外噴的水滴或灰塵：u 是 0–1 的進度，範圍外就藏起來 */
  function burst(a, u, x, y, z, reach, high, size) {
    const on = u > 0 && u < 1;
    a.bits.forEach((o, i) => {
      o.visible = on; if (!on) return;
      const t = (i / a.bits.length) * Math.PI * 2 + 0.4, far = reach * outQuad(u);
      o.position.set(x + Math.cos(t) * far, y + hill(u) * high * (i % 2 ? 1 : 0.65), z + Math.sin(t) * far * 0.7); o.scale.setScalar(size * (1 - u * u));
    });
  }

  /** 賽跑：起跑線上預備，時間到先蹲再衝，撞開門跑過去，或撞上門板彈回來 */
  function poseRunner(a, s, e, dt, good, bad) {
    const { body, neck, legs, neckY } = a.rig, hit = e - IMPACT.gates, side = a.to.x - a.from.x, enter = clock - asked;
    let z = a.at.z, lift = 0, pitch = 0, run = 0.08, rate = 7, turn = Math.PI / 2, nod = 0, stretch = 1, roll = 0;
    // 新的一題從後面跑上起跑線
    if (enter < 0.6 && !out) { z += (1 - outQuad(enter / 0.6)) * 7; run = 1 - smooth((enter - 0.3) / 0.3) * 0.92; rate = 20; }
    // 換跑道：身體轉向那一邊，真的用跑的過去
    if (a.go < 1 && Math.abs(side) > 0.1) { turn -= Math.sign(side) * hill(a.go) * 1.05; run = 0.8; rate = 22; }
    if (!out) { const wait = smooth((k - 0.8) / 0.2); pitch = wait * 0.07; z += wait * 0.25; nod = -wait * 0.12; }
    if ((good || bad) && hit < 0) {
      const u = clamp((e - 0.14) / (IMPACT.gates - 0.14));
      z = mix(LINE + 0.25, TOUCH, u ** 1.6); pitch = 0.07 + hill(e / 0.2) * 0.1; run = e < 0.12 ? 0.1 : 1; rate = 26; stretch = 1 + u * 0.1; nod = -0.2;
    } else if (good) {
      const u = clamp(hit / 0.55), party = (hit - 0.75) / 0.55;
      z = mix(TOUCH, -4.9, outQuad(u)); run = u < 1 ? 1 - u * 0.6 : 0.08; rate = 24; nod = -0.1;
      // 跑過去後轉身面對大家跳三下
      turn += smooth((hit - 0.4) / 0.35) * Math.PI;
      if (party > 0 && party < 3) { lift = Math.abs(Math.sin(party * Math.PI)) * 1.1; pitch = Math.cos(party * Math.PI * 2) * 0.1; run = 0.5; nod = 0.25; }
    } else if (bad) {
      const u = clamp(hit / 0.5), dizzy = smooth((hit - 0.4) / 0.2);
      z = mix(TOUCH, TOUCH + 2.6, outQuad(u)); lift = hill(u); pitch = hill(u) * 0.4 + dizzy * 0.16; run = 0.05 + hill(u) * 0.5; rate = 18;
      stretch = 1 - 0.3 * Math.exp(-hit * 12); nod = -dizzy * 0.25; roll = dizzy * Math.sin(hit * 6) * 0.1;
    }
    a.stride += dt * rate;
    const p = a.stride, gallop = smooth((run - 0.2) / 0.5);
    put(a, a.at.x, a.at.y + lift + Math.abs(Math.sin(p / 2)) * 0.28 * gallop, z);
    a.who.turn = turn; a.root.scale.set(a.base * stretch, a.base * (2 - stretch), a.base);
    body.rotation.set(roll, 0, pitch + Math.sin(p) * 0.11 * gallop);
    neck.rotation.set(roll * 1.5, 0, nod - Math.sin(p) * 0.1 * gallop + Math.sin(clock * 2.4 + s) * 0.03); neck.position.y = neckY;
    // 前腳一起、後腳一起，左右差一點點，才像在衝刺
    legs.forEach((leg, i) => { leg.rotation.z = Math.sin(p + (i > 1 ? 2.5 : 0) + (i % 2 ? 0.45 : 0)) * run * 0.95; });
    if ((good || bad) && hit < 0) burst(a, (e - 0.12) / 0.48, a.at.x, 0.3, LINE + 1.2, 1.3, 0.8, 1.3);
    else burst(a, bad ? hit / 0.45 : -1, a.at.x, 1.8, GATE + 0.7, 1.7, 1, 1);
    const ring = bad && hit > 0.4;
    a.stars.forEach((o, i) => { o.visible = ring; if (ring) { const t = clock * 4 + (i * Math.PI * 2) / 3; o.position.set(a.at.x + Math.cos(t) * 1.1, 3.5 + Math.sin(t * 2) * 0.1, z - 0.9 + Math.sin(t) * 0.6); o.rotation.y = t * 2; } });
  }

  /** 浮台上的人：跳過去、張手保持平衡，站錯就跟著歪掉、落水，再浮上來游回岸邊 */
  function posePerson(a, s, e, dt, good, bad) {
    const { body, top, neck, legs, arms } = a.rig, air = a.go < 1 ? hill(a.go) : 0, pad = a.to.z > 0 ? items.find((it) => it.s === s && Math.abs(it.x - a.to.x) < 0.01) : null;
    const fall = e - 0.2, wet = e - IMPACT.float, on = smooth((a.go - 0.7) / 0.3), away = s ? 1 : -1;
    let y = a.at.y, z = a.at.z, lift = air * 1.7, open = 0.3, flap = 0, kick = 0, lean = 0, tip = 0, turn = FRONT;
    // 落地那一下微微蹲
    const squash = 1 - (a.go < 1 ? hill((a.go - 0.75) / 0.25) * 0.14 : 0);
    if (pad && !(bad && fall > 0)) { y = mix(y, pad.y + 0.44 - Math.sin(pad.rx) * (a.to.z - PADZ), on); tip = -pad.rz * on * 0.8; lean = -pad.rx * on * 0.5; }
    // 跳的時候朝著要去的方向，落地再轉回來面對大家
    if (air) { const to = Math.atan2(-(a.to.z - a.from.z), a.to.x - a.from.x), d = Math.atan2(Math.sin(to - FRONT), Math.cos(to - FRONT)); turn += d * 0.6 * air; open = 0.3 + air * 1.5; kick = air * 0.75; }
    else if (pad) { open = 0.45 + k; flap = 0.08 + k * k * 0.3; }
    if (good && e > 0.25) { const u = (e - 0.25) / 0.5, hop = u < 4; lift = hop ? Math.abs(Math.sin(u * Math.PI)) * 0.8 : 0; open = 2.6; flap = 0.15; kick = hop ? 0.25 : 0; }
    if (bad && fall <= 0) { open = 1.7; flap = 0.7; }
    else if (bad && wet < 0) { const u = fall / (IMPACT.float - 0.2); y = mix(a.at.y + 0.25, -1.2, u * u) + hill(u) * 0.35; open = 2.3; flap = 0.9; kick = 0.7; tip = 0.4 * u * away; }
    else if (bad) {
      // 先整個沉下去，再浮到胸口，踢水游回岸邊
      const up = smooth((wet - 0.25) / 0.4), swim = smooth((wet - 0.85) / 1.1);
      y = mix(mix(-1.2, -3.9, outQuad(wet / 0.2)), SWIM, up) + Math.sin(clock * 5) * 0.07; z = mix(a.at.z, -1.5, swim); tip = (1 - up) * 0.4 * away;
      open = 1.25 + Math.sin(clock * 8) * 0.25; flap = 0.35; turn += hill((wet - 0.75) / 1.3) * Math.PI * 0.8;
    }
    put(a, a.at.x, y + lift, z); a.who.turn = turn; a.root.scale.set(a.base * (2 - squash), a.base * squash, a.base * (2 - squash));
    // 人朝鏡頭時，畫面上的左右傾是繞自己的 x 軸、前後傾是繞 z 軸
    body.rotation.set(tip, 0, lean); top.rotation.set(0, 0, -0.03); neck.rotation.set(0, 0, bad ? 0.1 : Math.sin(clock * 1.7 + s) * 0.03);
    legs.forEach((leg, i) => { leg.rotation.z = (i ? -1 : 1) * kick; });
    arms.forEach((arm, i) => { const d = i ? 1 : -1; arm.rotation.set(-d * (open + Math.sin(clock * 15 + i * 2) * flap), 0, d * kick * 0.5); });
    burst(a, bad ? wet / 0.6 : -1, a.at.x, 0.2, a.at.z, 2, 2.4, 1.5);
    a.rings.forEach((o, i) => { const u = bad ? (wet - i * 0.2) / 0.9 : -1; o.visible = u > 0 && u < 1; if (o.visible) { o.position.set(a.at.x, 0.19, a.at.z); o.scale.set(0.6 + u * 2.2, 1 - u * 0.7, 0.5 + u * 1.5); } });
  }

  const wide = { fruit: { f: [0, 6.2, 0], w: pk ? 32 : 22, h: 15.4, el: 9 }, float: { f: [0, 0.6, 1.9], w: pk ? 32.5 : 22, h: 11.5, el: 42 }, gates: { f: [0, 2.2, 0.6], w: pk ? 32 : 22, h: 15, el: 27 } }[kind];
  return {
    // sway 大於 0，人和羊才會一直動
    shots: { play: { ...wide, az: 0, sway: 0.01, tall: { w: pk ? 31 : 18.5, h: wide.h } } },
    land: { rail: false }, moving: [live, ...actors.flatMap((a) => [a.basket, a.fx].filter(Boolean))],
    ask(sides) { clear(); k = 0; out = null; sides.forEach((texts, s) => texts.forEach((t, i) => build(s, i, texts.length, t))); 
      asked = clock;
      for (const s of teams) {
        const a = actors[s];
        // 賽跑直接從後面跑進來；水上的人從他現在的位置跳回岸邊
        if (kind === "gates") a.at.set(center(s), ...START); else if (kind === "float") a.at.copy(a.root.position).multiplyScalar(SCALE);
        jump(a, center(s), ...START);
      }
      place(0);
    },
    move(s, i, n) { const pad = kind === "float" ? [0.6, PADZ - 0.85] : START; jump(actors[s], xOf(s, i, n), ...pad); },
    progress(v) { k = v; },
    reveal(answers, picks) { k = 1; out = { answers, picks, at: clock }; },
    tick(t) {
      // 用真的時間走：引擎給的 dt 一格最多 0.033 秒，白板掉格時動畫會比計分慢
      const dt = Math.min(0.15, t - (last ?? t)); last = t;
      clock += dt; place(dt); return true;
    },
    dispose: clear,
  };
};
