// 時鐘在首頁世界裡的地方：鐵道小鎮的鐘樓。鐘面正對鏡頭，牆、尖塔、旗子跟首頁的城堡同一套語彙。
import * as THREE from "three";
import { HAND_COLOR } from "@/components/atoms/Clock";
import { benchAt } from "@/components/home/islands/models";
import { BRAND } from "@/lib/design-tokens";
import { CANVAS_FAMILY, loadCanvasFont } from "@/lib/canvas-font";

const PX = 1024, R = 6, FACE_Y = 9.7, FRONT = 4.6;
const TAU = Math.PI * 2;

/** 鐘面：1–12 大字、60 格刻度；minutes 是外圈的 0、5、10… */
function paintFace(c, minutes) {
  const h = PX / 2;
  c.setTransform(1, 0, 0, 1, h, h);
  c.fillStyle = "#fffaf0"; c.beginPath(); c.arc(0, 0, h, 0, TAU); c.fill();
  c.textAlign = "center"; c.textBaseline = "middle";
  const ring = minutes ? 0.79 : 0.9;
  for (let i = 0; i < 60; i++) {
    const big = i % 5 === 0;
    c.save(); c.rotate((i / 60) * TAU); c.fillStyle = "#3b4560"; c.globalAlpha = big ? 1 : 0.55;
    const w = big ? 11 : 5, l = big ? 34 : 20;
    c.beginPath(); c.roundRect(-w / 2, -ring * h, w, l, w / 2); c.fill(); c.restore();
  }
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * TAU, r = (ring - 0.2) * h;
    c.fillStyle = BRAND.ink; c.font = `900 ${minutes ? 104 : 118}px ${CANVAS_FAMILY}`;
    c.fillText(String(i), Math.sin(a) * r, -Math.cos(a) * r + 6);
    if (!minutes) continue;
    c.fillStyle = HAND_COLOR.minute; c.font = `900 50px ${CANVAS_FAMILY}`;
    c.fillText(String((i % 12) * 5), Math.sin(a) * h * 0.895, -Math.cos(a) * h * 0.895 + 3);
  }
}

/** 掛在鐘面下的木牌：太陽是上午、月亮是下午 */
function paintSign(c, pm) {
  c.clearRect(0, 0, 512, 160);
  c.fillStyle = "#fffaf0"; c.beginPath(); c.roundRect(0, 0, 512, 160, 60); c.fill();
  c.fillStyle = pm ? "#3f6797" : "#f2a52e";
  c.beginPath();
  if (pm) { c.arc(120, 80, 46, 0.35, TAU - 1.25); c.quadraticCurveTo(104, 74, 120 + Math.cos(0.35) * 46, 80 + Math.sin(0.35) * 46); }
  else {
    c.arc(120, 80, 32, 0, TAU);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; c.moveTo(120 + Math.cos(a) * 42, 80 + Math.sin(a) * 42); c.lineTo(120 + Math.cos(a) * 58, 80 + Math.sin(a) * 58); }
    c.lineWidth = 11; c.lineCap = "round"; c.strokeStyle = c.fillStyle; c.stroke();
  }
  c.fill();
  c.fillStyle = BRAND.ink; c.font = `900 96px ${CANVAS_FAMILY}`; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(pm ? "下午" : "上午", 318, 85);
}

function board(width, height) {
  const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
  const map = new THREE.CanvasTexture(canvas); map.anisotropy = 8;
  return { c: canvas.getContext("2d"), map };
}

export function clockPlace({ K, g, F, theme, still, redraw, picture }) {
  const { m, mesh, slab, cyl, box, rbox } = K, { stone, stoneTop } = theme.teams.red, people = theme.people;
  const wall = m(stone, { top: stoneTop, brick: true }), trim = m(stoneTop), roof = m("#e2583a"), dark = m("#4a3028"), gold = m("#f2c14e"), iron = m("#3b4560");
  const add = (geo, mat, x, y, z, to = g) => mesh(geo, mat, to, x, y, z);
  const drum = (r0, r1, h, mat, x, y, z, seg = 24) => add(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y + h / 2, z);
  const arch = (w, h) => { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.absarc(0, h - r, r, 0, Math.PI, false); return s; };
  const relief = (s, d, mat, x, y, z) => add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 12 }), mat, x, y, z);

  // 石階、塔身、上下兩道腰線
  add(slab(23, 14.6, 0.5, 1.6), trim, 0, 0, 0.6); add(slab(21, 12.6, 0.5, 1.3), trim, 0, 0.5, 0.4);
  add(slab(14.6, 8.4, 16, 0.5), wall, 0, 1, 0);
  add(slab(15.4, 9.2, 0.7, 0.6), trim, 0, 16.6, 0);
  for (let i = -4; i <= 4; i++) add(slab(0.8, 0.8, 0.5, 0.12), trim, i * 1.65, 16.1, 4.4);
  // 四個角的圓塔，前面兩座高
  for (const [x, z, h, r, cone] of [[-7.7, 3.2, 17.2, 1.7, 5], [7.7, 3.2, 17.2, 1.7, 5], [-7.4, -3.2, 15.6, 1.5, 4.4], [7.4, -3.2, 15.6, 1.5, 4.4]]) {
    drum(r, r, h, wall, x, 1, z); drum(r + 0.12, r + 0.3, 1.2, wall, x, 1, z);
    drum(r + 0.3, r, 0.5, trim, x, h - 0.3, z); drum(r + 0.3, r + 0.3, 0.5, trim, x, h + 0.2, z);
    drum(r + 0.22, r + 0.62, 0.5, roof, x, h + 0.7, z); drum(0.07, r + 0.22, cone, roof, x, h + 1.2, z);
    add(new THREE.IcosahedronGeometry(0.24, 1), gold, x, h + 1.2 + cone, z);
    if (z < 0) continue;
    relief(arch(2, 3.4), 0.5, trim, x, 1, z + r - 0.14); relief(arch(1.4, 2.9), 0.08, dark, x, 1, z + r + 0.36);
    for (const y of [7.4, 12.4]) relief(arch(0.62, 1.6), 0.14, dark, x, y, z + r - 0.08);
  }
  // 大屋頂：四面斜頂，頂上是小鐘亭
  const cone = (r0, r1, h, y, mat, dz = 1) => { const o = add(new THREE.CylinderGeometry(r0, r1, h, 4).rotateY(Math.PI / 4), mat, 0, y + h / 2, 0); o.scale.z = dz; return o; };
  cone(9.4, 11, 0.7, 17.3, roof, 0.62); cone(3, 9.4, 5, 18, roof, 0.62);
  add(slab(4.6, 3.2, 0.5, 0.2), trim, 0, 22.9, 0);
  for (const x of [-1.7, 1.7]) for (const z of [-1, 1]) box(0.42, 2.8, 0.42, stoneTop, g, x, 24.7, z);
  add(slab(4.8, 3.4, 0.4, 0.2), trim, 0, 26, 0); cone(0.1, 3.5, 2.8, 26.4, roof, 0.72);
  drum(0.08, 0.08, 2.6, iron, 0, 29, 0, 8); add(new THREE.IcosahedronGeometry(0.22, 1), gold, 0, 31.7, 0);
  const cloth = new THREE.Shape(); cloth.moveTo(0, 0); cloth.bezierCurveTo(0.8, 0.3, 1.6, -0.2, 2.6, 0.05); cloth.lineTo(2.5, -1.2); cloth.bezierCurveTo(1.4, -1.4, 0.9, -0.95, 0, -1.2);
  relief(cloth, 0.1, m("#4a86c9"), 0.05, 31.4, 0);
  const bell = new THREE.Group(); bell.position.set(0, 25.9, 0); g.add(bell);
  mesh(new THREE.LatheGeometry([[0, 0], [0.42, -0.02], [0.6, -0.4], [0.68, -1], [0.98, -1.45], [0.9, -1.55], [0, -1.5]].map(([r, y]) => new THREE.Vector2(r, y)), 24), gold, bell); mesh(new THREE.SphereGeometry(0.24, 12, 10), iron, bell, 0, -1.65, 0);

  // 鐘面：深色外框、金邊、會吃影子的盤面
  const rim = (r0, r1, d, mat, z) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, TAU, false); const hole = new THREE.Path(); hole.absarc(0, 0, r0, 0, TAU, true); s.holes.push(hole); return add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.12, bevelSegments: 2, curveSegments: 48 }), mat, 0, FACE_Y, z); };
  rim(R + 0.1, R + 0.85, 0.7, m("#e2583a"), FRONT - 0.5); rim(R - 0.04, R + 0.2, 0.5, gold, FRONT - 0.45);
  const face = board(PX, PX), sign = board(512, 160);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(R + 0.08, 72), picture(face.map)); dial.position.set(0, FACE_Y, FRONT - 0.1); dial.receiveShadow = true; g.add(dial);
  // 指針有厚度，影子落在盤面上；時針短粗、分針細長
  const hands = new THREE.Group(); hands.position.set(0, FACE_Y, FRONT); g.add(hands);
  const hand = (w, l, color, z) => {
    const o = new THREE.Group(); o.position.z = z; hands.add(o);
    const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, -0.9); s.lineTo(-r, l - r); s.absarc(0, l - r, r, Math.PI, 0, true); s.lineTo(r, -0.9); s.absarc(0, -0.9, r, 0, Math.PI, true);
    mesh(new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 12 }), m(color, { top: color, right: color }), o); return o;
  };
  const hour = hand(0.62, 3, HAND_COLOR.hour, 0.02), minute = hand(0.36, 4.5, HAND_COLOR.minute, 0.26);
  const hub = cyl(0.52, 0.52, 0.34, "#3b4560", hands, 0, 0, 0.48, 28); hub.rotation.x = Math.PI / 2;
  // 上午／下午的牌子
  rbox(5.2, 1.86, 0.4, 0.2, "#a8744c", g, 0, 1.95, FRONT + 0.1);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(4.7, 1.47), picture(sign.map)); plate.position.set(0, 1.95, FRONT + 0.32); plate.receiveShadow = true; g.add(plate);

  // 廣場：長椅、路燈、等車的人和溜出來的羊
  const lamp = (x, z) => { cyl(0.4, 0.52, 0.4, "#3b4560", g, x, 0.2, z, 14); cyl(0.1, 0.14, 4.8, "#3b4560", g, x, 2.7, z, 10); add(new THREE.SphereGeometry(0.58, 18, 12), m("#ffe1a0", { top: "#fff3cf", right: "#ffd27a" }), x, 5.6, z); cyl(0.12, 0.44, 0.26, "#3b4560", g, x, 6.2, z, 14); };
  lamp(-11.6, 7.4); lamp(11.6, 7.4);
  benchAt(K, g, 14.4, 5.4, -0.5);
  const FACE = -Math.PI / 2, UP = Math.PI / 2;
  F.person([-10.4, 0, 9.6], FACE + 0.7, { coat: people.blue, scarf: people.red, skin: "#e2aa84", cap: people.yellow });
  F.person([-8.4, 0, 10.6], FACE + 0.3, { coat: people.orange, scarf: people.forest, skin: "#a66f4c", cap: people.night, size: 0.74 });
  F.person([10.2, 0, 10.4], FACE - 0.5, { coat: people.red, scarf: people.cream, skin: "#6a5138", cap: people.forest, pose: "up" });
  F.sheep([13.6, 0, 11], FACE - 0.9); F.sheep([-13, 0, 3], UP + 0.6, { size: 0.9 }); F.sheep([17.6, 0, 1], FACE - 0.3);
  F.duck([-15.8, -0.85, 9], FACE + 0.4); F.duck([-15.2, -0.85, 12], FACE - 0.2, 0.72);

  let angles = null, dragging = false, now = { hour: 0, minute: 0 }, shown = "", ring = 0;
  const target = { hour: 0, minute: 0 };
  return {
    moving: [bell, hour, minute, dial, plate],
    shots: {
      setup: { f: [0, 13.6, 2], w: 27, h: 32, el: 19, az: -19, sway: 6 },
      play: { f: [0, FACE_Y - 0.35, FRONT], w: 18, h: 16.4, el: 5, az: 0, tall: { w: 14.6, h: 17 } },
    },
    /** state：hour 0–23、minute、minutes 外圈要不要標分鐘、dragging 老師正在拖 */
    set(state) {
      const paint = `${state.minutes}|${state.hour >= 12}`;
      if (paint !== shown) {
        shown = paint;
        const draw = () => { if (shown !== paint) return; paintFace(face.c, state.minutes); paintSign(sign.c, state.hour >= 12); face.map.needsUpdate = sign.map.needsUpdate = true; redraw(); };
        draw(); loadCanvasFont("900 60px", "0123456789上午下午").then(draw, () => {});
      }
      dragging = state.dragging;
      target.hour = (state.hour % 12) * 30 + state.minute * 0.5; target.minute = state.minute * 6;
      if (!angles || still || dragging) { angles = { ...target }; }
    },
    cheer() { ring = 1; },
    tick(t, dt) {
      let busy = false;
      if (angles) for (const [k, o] of [["hour", hour], ["minute", minute]]) {
        // 走近的那一邊；老師拖的時候直接跟著，不追
        const gap = ((target[k] - angles[k] + 540) % 360) - 180;
        if (Math.abs(gap) > 0.05) { angles[k] += gap * (1 - Math.exp(-dt * 9)); busy = true; } else angles[k] = target[k];
        o.rotation.z = (-angles[k] * Math.PI) / 180;
      }
      if (ring > 0) { ring = Math.max(0, ring - dt / 2.4); bell.rotation.z = Math.sin(t * 9) * 0.55 * ring; busy = true; }
      return busy;
    },
  };
}
