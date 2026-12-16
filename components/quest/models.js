// 打怪闖關的 3D 模型：浮島、石板路、洞窟、三種怪物、騎士。
// 材質與零件借城堡戰的三色平塗（components/cannon/toon.js）與首頁浮島的 kit。
// 角色照 Pinterest 上 3D 玩具公仔的共通語彙做（只借語彙不抄造型）：頭佔一半、身體像豆子、短手短腳；
// 眼睛大、深色加大小兩顆反光；每隻一個一眼認得的剪影特徵（芽、獨眼與角、長耳獠牙、桶盔）；每隻二到三色。
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const V2 = THREE.Vector2;

/** 每隻怪物在路上隔多遠；騎士站在怪物前面多遠 */
export const SPACING = 6;
export const REACH = 2.7;
/** 一條路的寬度（一座島的寬）：比賽兩座島，合作一座寬一點 */
const LANE_W = 13;
const COOP_W = 17;

const lathe = (points, seg = 28) => new THREE.LatheGeometry(points.map(([r, y]) => new V2(r, y)), seg);
/** 純色（不分三色）：眼睛、反光點、腮紅 */
const flat = (K, hex) => K.m(hex, { top: hex, right: hex, noShade: true });

/** 第 i 隻怪物站在哪：路往島的深處（-z）走，左右輕輕擺 */
export const spotOf = (i) => new THREE.Vector3(Math.sin(i * 1.15 + 0.4) * 1.1, 0, -i * SPACING);

const INK = "#33262b";

/** 一雙大眼：深色橢圓、左上一顆大反光、右下一顆小的（參考圖的玩具公仔都是這樣） */
function eyes(K, g, { x, y, z, r, tilt = 0 }) {
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * x, y, z); e.rotation.y = s * tilt; g.add(e);
    K.mesh(new THREE.SphereGeometry(r, 18, 14), flat(K, INK), e).scale.set(0.82, 1.08, 0.5);
    const big = K.mesh(new THREE.SphereGeometry(r * 0.36, 12, 8), flat(K, "#fffaf0"), e, -r * 0.26, r * 0.36, r * 0.38); big.castShadow = false;
    const small = K.mesh(new THREE.SphereGeometry(r * 0.15, 8, 6), flat(K, "#fffaf0"), e, r * 0.24, -r * 0.3, r * 0.4); small.castShadow = false;
  }
}

function cheeks(K, g, { x, y, z, r }) {
  for (const s of [-1, 1]) {
    const c = K.mesh(new THREE.SphereGeometry(r, 12, 8), flat(K, "#f79a8d"), g, s * x, y, z);
    c.scale.set(1, 0.55, 0.3);
    c.castShadow = false;
  }
}

/** 張開的嘴：半圓深色，裡面一小塊舌頭；fangs 是上排露出幾顆牙 */
function mouth(K, g, { y, z, w, h, fangs = [] , tongue = true }) {
  const m = new THREE.Group(); m.position.set(0, y, z); g.add(m);
  const shape = new THREE.Shape(); shape.moveTo(-w, 0); shape.quadraticCurveTo(0, 0.12 * h, w, 0); shape.quadraticCurveTo(w * 0.8, -h, 0, -h); shape.quadraticCurveTo(-w * 0.8, -h, -w, 0);
  K.mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false }), flat(K, INK), m).castShadow = false;
  if (tongue) { const t = K.mesh(new THREE.SphereGeometry(w * 0.5, 14, 8), flat(K, "#f07f86"), m, 0, -h * 0.72, 0.02); t.scale.set(1, 0.45, 0.3); t.castShadow = false; }
  for (const fx of fangs) K.mesh(new THREE.ConeGeometry(w * 0.16, h * 0.42, 8).rotateZ(Math.PI), flat(K, "#fffaf0"), m, fx * w, -h * 0.16, 0.05).castShadow = false;
  return m;
}

/** 第一種（一滴血）：頭上長一片芽的果凍，眼睛大、張嘴笑，底下往外淌 */
export function slime(K) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const jelly = K.m("#5fcfa0", { top: "#8fe4bf", right: "#3fae80" });
  K.mesh(lathe([[0, 0], [0.98, 0], [1.14, 0.1], [1.16, 0.36], [1.04, 0.76], [0.78, 1.1], [0.46, 1.34], [0.2, 1.5], [0.06, 1.62], [0, 1.64]], 32), jelly, body);
  for (const [x, z, r] of [[-1.08, 0.42, 0.28], [1.1, 0.3, 0.22], [0.6, 1.0, 0.18], [-0.5, 1.04, 0.14]]) {
    const d = K.mesh(new THREE.SphereGeometry(r, 14, 10), jelly, body, x, 0.05, z); d.scale.y = 0.42;
  }
  eyes(K, body, { x: 0.36, y: 0.78, z: 0.92, r: 0.22, tilt: 0.3 });
  cheeks(K, body, { x: 0.68, y: 0.52, z: 0.88, r: 0.13 });
  mouth(K, body, { y: 0.52, z: 1.1, w: 0.2, h: 0.2 });
  // 頭上的芽：一根短莖、兩片葉子往兩邊翹
  const leaf = K.m("#3f9a6c", { top: "#5dbb86", right: "#2f7d55" });
  K.cyl(0.04, 0.05, 0.3, "#3f9a6c", body, 0, 1.74, 0, 8);
  for (const s of [-1, 1]) {
    const l = K.mesh(new THREE.SphereGeometry(0.22, 14, 10), leaf, body, s * 0.2, 1.9, 0);
    l.scale.set(1.2, 0.35, 0.7); l.rotation.z = s * 0.45;
  }
  return { g, body, kind: "slime", head: 2.1 };
}

/** 第二種（兩滴血）：獨眼小怪，膠囊身體、兩支小角、露兩顆牙，短手短腳 */
export function cyclops(K) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const fur = K.m("#9c7fe0", { top: "#bba5f0", right: "#7b5fc4" });
  const belly = K.m("#e6dcfa", { top: "#f3eefd", right: "#cfc2ef" });
  for (const s of [-1, 1]) { const f = K.mesh(new THREE.SphereGeometry(0.3, 16, 12), fur, body, s * 0.42, 0.18, 0.1); f.scale.set(1, 0.65, 1.25); }
  K.mesh(new THREE.CapsuleGeometry(0.82, 0.75, 10, 28), fur, body, 0, 1.22, 0);
  const b = K.mesh(new THREE.SphereGeometry(0.6, 22, 16), belly, body, 0, 0.92, 0.42); b.scale.set(1, 0.95, 0.55);
  // 一顆大眼：白眼球、深色瞳孔、反光
  const eye = new THREE.Group(); eye.position.set(0, 1.62, 0.66); body.add(eye);
  K.mesh(new THREE.SphereGeometry(0.4, 22, 16), K.m("#fffaf0", { top: "#ffffff", right: "#ece6da" }), eye).scale.set(1, 1, 0.6);
  K.mesh(new THREE.SphereGeometry(0.22, 18, 12), flat(K, INK), eye, 0, -0.03, 0.17).scale.set(1, 1.1, 0.5);
  K.mesh(new THREE.SphereGeometry(0.08, 10, 8), flat(K, "#fffaf0"), eye, -0.07, 0.06, 0.28).castShadow = false;
  // 眼皮上緣一條，看起來有點兇但可愛
  K.mesh(new THREE.TorusGeometry(0.4, 0.06, 6, 18, Math.PI), fur, eye, 0, 0.04, 0.02).rotation.x = -0.25;
  mouth(K, body, { y: 1.16, z: 0.8, w: 0.32, h: 0.22, fangs: [-0.45, 0.45], tongue: false });
  const horn = K.m("#f6e2b6", { top: "#fff3d8", right: "#dcc191" });
  for (const s of [-1, 1]) { const h = K.mesh(new THREE.ConeGeometry(0.17, 0.5, 12), horn, body, s * 0.46, 2.36, 0); h.rotation.z = -s * 0.42; }
  for (const s of [-1, 1]) {
    const a = K.mesh(new THREE.CapsuleGeometry(0.15, 0.32, 6, 12), fur, body, s * 0.92, 1.02, 0.1); a.rotation.z = s * 0.75;
  }
  return { g, body, kind: "cyclops", head: 2.75 };
}

/** 第三種（三滴血）：大獸人，圓滾滾、長耳朵、下排獠牙往上翹，扛一根狼牙棒 */
export function orc(K) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const skin = K.m("#7fbf55", { top: "#a2d679", right: "#5f9c3c" });
  for (const s of [-1, 1]) {
    K.mesh(new THREE.CapsuleGeometry(0.22, 0.3, 6, 12), skin, body, s * 0.36, 0.3, 0);
    const foot = K.mesh(new THREE.SphereGeometry(0.28, 14, 10), K.m("#6b4a35"), body, s * 0.38, 0.1, 0.1); foot.scale.set(1, 0.5, 1.3);
  }
  const trunk = K.mesh(new THREE.SphereGeometry(0.92, 26, 20), skin, body, 0, 1.05, 0); trunk.scale.set(1.08, 0.88, 0.95);
  // 腰布與皮帶
  K.mesh(lathe([[0.86, 0.42], [0.98, 0.62], [0.98, 0.84], [0, 0.84]], 28), K.m("#d9534a", { top: "#ec7266", right: "#b23a33" }), body);
  K.mesh(new THREE.TorusGeometry(0.94, 0.08, 8, 28).rotateX(Math.PI / 2), K.m("#6b4a35"), body, 0, 0.86, 0);
  K.mesh(new RoundedBoxGeometry(0.3, 0.24, 0.1, 2, 0.05), K.m("#f2c14e", { top: "#ffd978" }), body, 0, 0.86, 0.95);
  // 頭：大圓臉，下巴寬
  const head = new THREE.Group(); head.position.set(0, 2.2, 0.08); body.add(head);
  const face = K.mesh(new THREE.SphereGeometry(0.88, 28, 22), skin, head); face.scale.set(1.12, 0.96, 1);
  for (const s of [-1, 1]) {
    // 長耳朵往兩邊斜斜伸出去
    const ear = K.mesh(new THREE.ConeGeometry(0.24, 0.95, 12), skin, head, s * 1.18, 0.12, -0.05);
    ear.rotation.z = -s * (Math.PI / 2 - 0.35); ear.scale.z = 0.5;
    K.mesh(new THREE.ConeGeometry(0.09, 0.32, 10), K.m("#fff6e2", { top: "#ffffff", right: "#e6dcc4" }), head, s * 0.34, -0.3, 0.8).rotation.x = -0.2;
  }
  eyes(K, head, { x: 0.32, y: 0.1, z: 0.78, r: 0.17, tilt: 0.25 });
  // 濃眉往中間壓
  for (const s of [-1, 1]) K.mesh(new RoundedBoxGeometry(0.38, 0.11, 0.12, 2, 0.05), flat(K, "#3b2a2e"), head, s * 0.32, 0.36, 0.8).rotation.z = s * 0.28;
  // 嘴角上揚、獠牙露在外面：壞壞地笑
  K.mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 16, Math.PI), flat(K, INK), head, 0, -0.18, 0.86).rotation.z = Math.PI;
  // 頭頂一撮綁起來的頭髮
  const hair = K.m("#3b2a2e", { top: "#5a4148", right: "#2a1d21" });
  K.mesh(new THREE.SphereGeometry(0.28, 16, 12), hair, head, 0, 0.88, -0.1).scale.set(1, 0.8, 1);
  K.mesh(new THREE.ConeGeometry(0.16, 0.5, 10), hair, head, 0, 1.18, -0.18).rotation.x = -0.4;
  // 手：右手扛狼牙棒
  const arm = (s) => {
    const a = new THREE.Group(); a.position.set(s * 0.98, 1.45, 0.05); body.add(a);
    K.mesh(new THREE.CapsuleGeometry(0.22, 0.5, 6, 12), skin, a, 0, -0.35, 0);
    K.mesh(new THREE.SphereGeometry(0.26, 14, 10), skin, a, 0, -0.72, 0.05);
    a.rotation.z = s * 0.4;
    return a;
  };
  arm(-1);
  const right = arm(1); right.rotation.set(-0.7, 0, 0.35);
  const club = new THREE.Group(); club.position.set(0, -0.74, 0.08); club.rotation.x = 0.7; right.add(club);
  const wood = K.m("#b98255", { top: "#d39e6e", right: "#93623c" });
  K.mesh(new THREE.CylinderGeometry(0.1, 0.08, 1, 10), wood, club, 0, 0.3, 0);
  K.mesh(new THREE.CapsuleGeometry(0.24, 0.6, 6, 14), wood, club, 0, 1.05, 0);
  // 棒頭上幾顆鈍鈍的石釘，往外凸
  for (const [x, y, z] of [[0.24, 0.92, 0], [-0.24, 1.12, 0.05], [0.02, 1.24, 0.24], [0.05, 0.86, -0.24], [-0.1, 1.4, -0.12]]) {
    const spike = K.mesh(new THREE.ConeGeometry(0.07, 0.2, 7), K.m("#e6e0f0", { top: "#ffffff" }), club, x, y, z);
    spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, (y - 1.05) * 0.8, z).normalize());
  }
  return { g, body, kind: "orc", head: 3.25 };
}

/** 隊伍的小騎士：水桶頭盔整個罩住頭、正面一道 T 字縫，隊色羽毛、披風與圓盾 */
export function knight(K, team) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const steel = K.m("#c9ced9", { top: "#eceff4", right: "#a0a6b8" });
  const color = K.m(team.main, { top: team.light, right: team.dark });
  for (const s of [-1, 1]) { const b = K.mesh(new THREE.SphereGeometry(0.2, 14, 10), K.m("#6b4a35"), body, s * 0.2, 0.12, 0.05); b.scale.set(1, 0.7, 1.3); }
  K.mesh(lathe([[0, 0.18], [0.46, 0.18], [0.5, 0.3], [0.42, 0.88], [0.3, 1.0], [0, 1.0]]), color, body);
  K.mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.1, 22), K.m("#6b4a35"), body, 0, 0.42, 0);
  // 披風：背後一片往下展開
  const cape = K.mesh(lathe([[0.32, 0.95], [0.6, 0.12], [0.62, 0.08]], 20).scale(1, 1, 0.6), K.m(team.dark, { top: team.main, right: team.dark }), body, 0, 0, -0.12);
  cape.scale.set(1, 1, 0.7);
  // 頭盔：圓頂桶子，正面 T 字縫
  const helm = new THREE.Group(); helm.position.set(0, 1.42, 0); body.add(helm);
  K.mesh(new THREE.CylinderGeometry(0.56, 0.6, 0.72, 28), steel, helm, 0, 0, 0);
  K.mesh(new THREE.SphereGeometry(0.56, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), steel, helm, 0, 0.36, 0).scale.y = 0.75;
  K.mesh(new THREE.TorusGeometry(0.6, 0.05, 6, 28).rotateX(Math.PI / 2), steel, helm, 0, -0.34, 0);
  K.mesh(new RoundedBoxGeometry(0.62, 0.1, 0.1, 2, 0.04), flat(K, INK), helm, 0, 0.06, 0.55);
  K.mesh(new RoundedBoxGeometry(0.1, 0.36, 0.1, 2, 0.04), flat(K, INK), helm, 0, -0.1, 0.57);
  const plume = K.mesh(new THREE.SphereGeometry(0.24, 16, 10), color, helm, 0, 0.82, -0.1); plume.scale.set(0.55, 1.2, 1.5); plume.rotation.x = -0.4;
  // 左手圓盾（隊色、中間一顆黃星）、右手劍
  const shield = new THREE.Group(); shield.position.set(-0.56, 0.62, 0.26); shield.rotation.y = -0.45; body.add(shield);
  K.mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 26).rotateX(Math.PI / 2), color, shield);
  K.mesh(new THREE.TorusGeometry(0.4, 0.05, 6, 26), K.m("#b98255"), shield, 0, 0, 0.03);
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.09 : 0.2, a = (i / 10) * Math.PI * 2 + Math.PI / 2; if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r); else star.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  K.mesh(new THREE.ExtrudeGeometry(star, { depth: 0.04, bevelEnabled: false }), K.m("#f2c14e", { top: "#ffd978" }), shield, 0, 0, 0.05);
  const arm = new THREE.Group(); arm.position.set(0.48, 0.8, 0.05); body.add(arm);
  K.mesh(new THREE.SphereGeometry(0.13, 12, 10), color, arm, 0, -0.1, 0);
  const sword = new THREE.Group(); sword.position.set(0, -0.16, 0.08); arm.add(sword);
  K.mesh(new RoundedBoxGeometry(0.08, 0.22, 0.08, 2, 0.03), K.m("#6b4a35"), sword, 0, 0, 0);
  K.mesh(new RoundedBoxGeometry(0.34, 0.07, 0.1, 2, 0.03), K.m("#f2c14e"), sword, 0, 0.13, 0);
  K.mesh(new RoundedBoxGeometry(0.13, 0.8, 0.05, 2, 0.03), steel, sword, 0, 0.56, 0);
  arm.rotation.x = -0.3;
  return { g, body, arm };
}

/** 路的盡頭：石頭小山挖一個洞，兩旁插火把 */
function cave(K, g, z) {
  const rock = (c, top) => K.m(c, { top });
  const hill = new THREE.Group(); hill.position.set(0, 0, z); g.add(hill);
  for (const [x, y, zz, s, c] of [[-2.6, 1.3, 0, 2.2, "#a79fc8"], [2.7, 1.2, 0.2, 2.1, "#a79fc8"], [0, 3.1, -0.6, 2.4, "#b9b1d4"], [-1.6, 3.6, -1.6, 1.6, "#cdc6e4"], [1.8, 3.3, -1.2, 1.7, "#b9b1d4"], [0, 1.5, -1.8, 2.6, "#8f86b3"]]) {
    const o = K.mesh(new THREE.DodecahedronGeometry(1, 1), rock(c), hill, x, y, zz); o.scale.set(s, s * 0.95, s * 0.9); o.rotation.set(0.2, x, 0.1);
  }
  // 洞口：拱形挖空、裡面是深色
  const arch = new THREE.Shape(); arch.moveTo(-1.25, 0); arch.lineTo(-1.25, 1.5); arch.absarc(0, 1.5, 1.25, Math.PI, 0, true); arch.lineTo(1.25, 0); arch.closePath();
  K.mesh(new THREE.ShapeGeometry(arch), flat(K, "#3a2a3e"), hill, 0, 0.02, 1.62).castShadow = false;
  const rim = new THREE.Shape(); rim.moveTo(-1.6, 0); rim.lineTo(-1.6, 1.5); rim.absarc(0, 1.5, 1.6, Math.PI, 0, true); rim.lineTo(1.6, 0); rim.lineTo(1.25, 0); rim.lineTo(1.25, 1.5); rim.absarc(0, 1.5, 1.25, 0, Math.PI, false); rim.lineTo(-1.25, 0); rim.closePath();
  K.mesh(new THREE.ExtrudeGeometry(rim, { depth: 0.5, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 }), K.m("#cfc6e0", { top: "#e6e0f0" }), hill, 0, 0, 1.3);
  for (const s of [-1, 1]) torch(K, hill, s * 2.15, 1.9);
  return hill;
}

/** 插在地上的火把；火焰另外回傳，會晃 */
export function torch(K, g, x, z, h = 1.5) {
  K.cyl(0.06, 0.08, h, "#7a5238", g, x, h / 2, z, 8);
  K.cyl(0.2, 0.13, 0.2, "#3b4560", g, x, h + 0.05, z, 10);
  const flame = new THREE.Group(); flame.position.set(x, h + 0.16, z); g.add(flame);
  const outer = K.mesh(new THREE.ConeGeometry(0.2, 0.55, 10).translate(0, 0.27, 0), flat(K, "#f2b632"), flame); outer.castShadow = false;
  const inner = K.mesh(new THREE.ConeGeometry(0.1, 0.3, 8).translate(0, 0.16, 0.04), flat(K, "#fff3dc"), flame); inner.castShadow = false;
  return flame;
}

/**
 * 一座長條浮島：前面是騎士出發的空地，中間一條石板路，monsters 隻怪物站在路上，最後是洞窟。
 * cx 是島的中心 x；回傳每一格的世界座標與會動的火焰。
 */
export function lane(K, g, { cx, width, monsters, seed = 0, soil = ["#8f86b3", "#a99fcb", "#5e5583"] }) {
  const isle = new THREE.Group(); isle.position.x = cx; g.add(isle);
  const back = -(monsters - 1) * SPACING - 5;
  const front = REACH + 6;
  const depth = front - back + 4;
  const mid = (front + back) / 2;
  const base = new THREE.Group(); base.position.z = mid; isle.add(base);
  K.base(base, width, depth, soil[0], soil[1], soil[2], "#5fae8c", "#7cc6a3");
  // 石板路：每一格之間鋪三塊，最前面接到出發點
  const paving = K.m("#e6dcc4", { top: "#f3ead6", right: "#cbbd9c" });
  const steps = [];
  for (let i = -1; i < monsters; i++) {
    const a = i < 0 ? new THREE.Vector3(0, 0, REACH + 2.5) : spotOf(i), b = spotOf(i + 1);
    if (i === monsters - 1) b.set(0, 0, back + 0.5);
    for (let k = 0; k < 3; k++) {
      const p = a.clone().lerp(b, k / 3);
      const tile = K.mesh(K.slab(2.3 - (k % 2) * 0.3, 1.5, 0.14, 0.45), paving, isle, p.x + (k % 2 ? 0.15 : -0.1), 0, p.z);
      tile.rotation.y = (((i * 3 + k + seed) * 0.37) % 0.4) - 0.2;
    }
    if (i >= 0) steps.push(spotOf(i).add(new THREE.Vector3(cx, 0, 0)));
  }
  // 每隻怪物腳下一塊圓石台
  for (let i = 0; i < monsters; i++) { const p = spotOf(i); K.mesh(K.slab(3, 3, 0.22, 1.4), K.m("#d9cdb2", { top: "#ebe1ca" }), isle, p.x, 0, p.z); }
  const lair = cave(K, isle, back - 0.5);
  // 路兩旁的樹、石頭、火把；z 照路的長度撒，左右交錯
  const flames = [...lair.children.filter((o) => o.isGroup)];
  const rnd = mulberry(7 + seed * 13);
  for (let z = front - 1; z > back + 3; z -= 3.2) {
    for (const s of [-1, 1]) {
      const x = s * (width / 2 - 1.4 - rnd() * 1.2);
      const pick = rnd();
      if (pick < 0.45) K.round(isle, x, z + rnd(), 0.6 + rnd() * 0.25);
      else if (pick < 0.75) K.pine(isle, x, z + rnd(), 0.6 + rnd() * 0.25);
      else K.rock(isle, x, z + rnd(), 0.4 + rnd() * 0.3);
    }
  }
  for (let i = 0; i < monsters; i += 2) for (const s of [-1, 1]) { const p = spotOf(i); flames.push(torch(K, isle, p.x + s * 2.2, p.z - 1.3, 1.05)); }
  return { isle, steps: steps, start: new THREE.Vector3(cx, 0, REACH + 1.5), flames, back, front };
}

function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const LANE_WIDTH = { versus: LANE_W, coop: COOP_W };
