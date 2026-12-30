// 24 個單元各自的主角道具。模型直接用各單元場景的零件，這裡只負責擺；拿不到的（藏在引擎裡）照原本的尺寸重做一份。
// 每一項把道具加進 g，腳踩在 y 0、正面朝 +z；大小隨意，studio.js 會自己框。回傳的函式在拍之前拿到鏡頭。
import * as THREE from "three";
import atlas from "@/components/home/generated/monopoly-atlas.webp";
import { homeCastle } from "@/components/home/islands/castle";
import { folk } from "@/components/home/islands/folk";
import { gachaMachine, toyTrain, wheelStand } from "@/components/home/islands/models";
import { MONEY, moneyMint } from "@/components/coin/money3d";
import { piggy } from "@/components/coin/picnic-place";
import { register, screen } from "@/components/coin/till-place";
import { clockPlace } from "@/components/clock/place";
import { buildTicket, parseTicket, ticketLights } from "@/components/draw/ticket";
import { createAnimals } from "@/components/noise/animals";
import { guardian } from "@/components/quest/guardians";
import { basket, priceSign } from "@/components/shop/props";
import { buildProduct } from "@/components/shop/products";
import { TEAM } from "@/components/territory/layout";
import { FACE_UP } from "@/lib/draw/dice-tray";
import { PANEL } from "@/lib/ladder/table";
import { FACE_NORMALS } from "@/lib/monopoly/dice-math";
import { SPECIES } from "@/lib/noise/meadow";
import { flagColor } from "@/lib/scoreboard/rules";

const RED = "#e2583a", IRON = "#3b4560", TIMBER = "#a8744c", WOOD = "#c58a5f", CREAM = "#fff3dc", GOLD = "#f2c14e", INK = "#020d15", STONE = "#efd3a3", STONE_TOP = "#f9e3c3", GRASS = "#5fae8c", GRASS_TOP = "#7cc6a3";
const UP = Math.PI / 2, TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
const FAMILY = '"TeachBox Unit", "TeachBox Unit Text"';

const canvasMap = (w, h, draw) => { const c = Object.assign(document.createElement("canvas"), { width: w, height: h }); draw(c.getContext("2d")); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 16; return map; };
/** 一塊透明底的字，正面朝 +z；size 是字高佔牌子高度的幾成 */
function word(text, w, h, { color = INK, size = 0.86 } = {}) {
  const map = canvasMap(1024, Math.round((1024 * h) / w), (c) => {
    const H = c.canvas.height; c.fillStyle = color; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.font = `900 ${H * size}px ${FAMILY}`; c.fillText(text, 512, H * (0.5 + size * 0.36), 1000);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
}
/** 平塗、三面同色：花紋、眼睛、字這種不該分明暗的 */
const flat = (K, c) => K.m(c, { top: c, right: c });
/** 有圓角的板子立起來，正面朝 +z、底貼 y 0 */
const plate = (K, w, h, d, r, mat, parent) => K.mesh(K.slab(w, h, d, r).rotateX(UP).translate(0, h / 2, 0), mat, parent, 0, 0, 0);
/** 一枚立著的錢：腳在 (x, 0, z)，往後靠 lean */
function standing(mint, parent, value, x, z, { s = 0.68, turn = 0, lean = 0.3, y = 0 } = {}) {
  const o = mint.take(value), foot = new THREE.Group(); foot.position.set(x, y, z); foot.rotation.set(-lean, turn, 0, "YXZ");
  o.scale.setScalar(s); o.position.y = (s * MONEY[value].h) / 2; foot.add(o); parent.add(foot); return foot;
}
/** 一枚平躺的錢 */
function lying(mint, parent, value, x, y, z, { s = 0.68, turn = 0 } = {}) {
  const o = mint.take(value); o.scale.setScalar(s); o.rotation.set(-UP, 0, turn); o.position.set(x, y, z); parent.add(o); return o;
}

const PIPS = [[[0, 0]], [[-1, 1], [1, -1]], [[-1, 1], [0, 0], [1, -1]], [[-1, -1], [-1, 1], [1, -1], [1, 1]], [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]], [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]];
/** 抽籤島的骰子：指定哪一面朝上、哪一面朝前 */
function dieAt(K, g, { top, front, x, y = 0, z, s, turn }) {
  const normal = (n) => V(...FACE_NORMALS[n - 1]), o = new THREE.Group(), body = new THREE.Group(), a = normal(top), b = normal(front); g.add(o); o.add(body); o.position.set(x, y + s / 2, z); o.scale.setScalar(s); o.rotation.y = turn;
  body.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(a.clone().cross(b), a, b).transpose());
  K.rbox(1, 1, 1, 0.14, CREAM, body, 0, 0, 0);
  FACE_NORMALS.forEach((n, i) => {
    const zed = V(...n), up = V(...FACE_UP[i]), to = new THREE.Matrix4().makeBasis(up.clone().cross(zed), up, zed), r = i ? 0.1 : 0.17;
    for (const [px, py] of PIPS[i]) K.mesh(new THREE.CylinderGeometry(r, r, 0.024, 32).rotateX(UP).translate(px * 0.25, py * 0.25, 0.5).applyMatrix4(to), flat(K, i ? "#22203a" : RED), body).castShadow = false;
  });
}

export const COVERS = {
  /** 城堡是首頁那座，大砲照城堡戰的比例放大到縮圖也看得見 */
  "quiz-cannon"({ K, g }) {
    const { m, mesh } = K;
    const flag = m(RED);
    const castle = homeCastle(K, { stoneTop: "#f9e3c3", M: { stonePlain: m("#efd3a3", { top: "#f9e3c3" }), roof: m(RED, { top: "#ef7352" }), flag } });
    castle.position.set(-3.4, 0, -3); castle.rotation.y = 0.1; g.add(castle);
    const gun = new THREE.Group(); gun.position.set(9.6, 0, 4.4); gun.rotation.y = -0.2; gun.scale.setScalar(3.9); g.add(gun);
    mesh(new THREE.BoxGeometry(1.9, 0.45, 1.05), m(TIMBER), gun, -0.2, 0.65, 0);
    const lathe = [[0, 0], [0.44, 0], [0.48, 0.16], [0.35, 0.32], [0.3, 1.7], [0.39, 1.76], [0.39, 2], [0.24, 2], [0.24, 1.9], [0, 1.9]];
    const pivot = new THREE.Group(); pivot.position.set(0.1, 1.05, 0); gun.add(pivot);
    const barrel = mesh(new THREE.LatheGeometry(lathe.map(([x, y]) => new THREE.Vector2(x, y)), 28).translate(0, -0.6, 0), m(IRON), pivot);
    barrel.rotation.z = -Math.PI / 2 + 0.62;
    mesh(new THREE.TorusGeometry(0.34, 0.09, 8, 24).rotateX(Math.PI / 2), flag, barrel, 0, 1.05, 0);
    for (const z of [-0.72, 0.72]) {
      mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.22, 24).rotateX(Math.PI / 2), m(TIMBER), gun, 0.15, 0.62, z);
      mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 12).rotateX(Math.PI / 2), m(IRON), gun, 0.15, 0.62, z);
    }
    const ball = (x, y, z) => mesh(new THREE.SphereGeometry(0.95, 24, 16), m(IRON), g, x, y, z);
    ball(0.2, 0.95, 8.8); ball(2.1, 0.95, 8.8); ball(1.15, 0.95, 7.2); ball(1.15, 2.5, 8.3);
  },

  /** 一杯標了 65 元的珍奶，前面剛好的錢：50、10、5 */
  "coin-pay"({ K, P, g, redraw, picture }) {
    const sign = priceSign(K, redraw), mint = moneyMint({ P, picture, redraw });
    // 牌子墊高，前面的硬幣才不會擋到字
    K.rbox(6.2, 1.15, 2, 0.2, "#c58a5f", g, 1.7, 0.575, -0.6);
    sign.g.position.set(1.7, 1.15, -0.6); g.add(sign.g); sign.write(65);
    const tea = new THREE.Group(); tea.position.set(-3.7, 0, 0.2); tea.scale.setScalar(2.25); g.add(tea); tea.add(buildProduct(K, "milk-tea"));
    for (const [value, x, z, turn] of [[50, -0.9, 3.1, 0.3], [10, 1.75, 3, 0.22], [5, 4.1, 2.7, 0.14]]) {
      const o = mint.take(value), stand = new THREE.Group(); stand.position.set(x, 0, z); stand.rotation.set(-0.3, turn, 0, "YXZ"); o.scale.setScalar(0.68); o.position.y = 0.68 * MONEY[value].h / 2; stand.add(o); g.add(stand);
    }
    g.rotation.y = 0.16;
  },

  /** 計時器實際的錶面：藍環、米色底軌、中間數字，做成有厚度的一塊 */
  timer({ K, g }) {
    const { m, mesh, rbox } = K, R = 4, W = 0.82, face = new THREE.Group();
    face.position.set(0, R + W / 2 + 0.5, 0); face.rotation.x = -0.08; g.add(face);
    const arc = (r0, r1, from, to, depth) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, from, to, true); s.absarc(0, 0, r0, to, from, false); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 72 }); };
    const top = Math.PI / 2, left = 0.75, end = top - Math.PI * 2 * left;
    mesh(new THREE.CylinderGeometry(R + W * 0.8, R + W * 0.8, 1.1, 96).rotateX(Math.PI / 2), m("#fdfbf6", { top: "#ffffff", right: "#e3dac8" }), face, 0, 0, -0.55);
    mesh(arc(R - W / 2, R + W / 2, top, top - Math.PI * 2 + 0.0001, 0.12), m("#d8cdb8", { top: "#d8cdb8", right: "#d8cdb8" }), face, 0, 0, 0);
    const blue = m("#02569b", { top: "#1f6fb4", right: "#02569b" });
    mesh(arc(R - W / 2, R + W / 2, top, end, 0.32), blue, face, 0, 0, 0.12).receiveShadow = false;
    for (const a of [top, end]) mesh(new THREE.CylinderGeometry(W / 2, W / 2, 0.32, 32).rotateX(Math.PI / 2), blue, face, Math.cos(a) * R, Math.sin(a) * R, 0.279).receiveShadow = false;
    const text = word("03:45", 6.1, 2.2, { size: 340 / 369 }); text.position.z = 0.03; face.add(text);
    for (const s of [-1, 1]) rbox(1.1, 1.1, 2.6, 0.3, "#02569b", g, s * 2.3, 0.55, -0.4);
    g.rotation.y = 0.2;
  },

  /** 抽籤島的轉盤，盤面用原本那四色，指針朝下 */
  wheel({ K, g }) {
    const { root, wheel } = wheelStand(K, g), colors = [GOLD, RED, CREAM, "#4a86c9"];
    for (let i = 0; i < 8; i++) K.mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.36, 12, 1, false, (i / 8) * TAU, TAU / 8).rotateX(UP), flat(K, colors[i % 4]), wheel);
    K.mesh(new THREE.TorusGeometry(2.72, 0.17, 12, 72), K.m(IRON), wheel, 0, 0, 0.04);
    for (let i = 0; i < 8; i++) K.mesh(new THREE.SphereGeometry(0.13, 14, 10), K.m("#fffaf0"), wheel, Math.cos((i / 8) * TAU) * 2.72, Math.sin((i / 8) * TAU) * 2.72, 0.2);
    root.rotation.y = 0.12;
  },

  /** 熊和兔子，後面那排柵欄就是音量格 */
  noise({ K, g }) {
    const bars = ["#57ad7b", "#57ad7b", "#57ad7b", GOLD, GOLD, RED, RED];
    bars.forEach((c, i) => {
      const w = 0.62, h = 2.7 + i * 0.62, s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, h - w); s.absarc(0, h - w, w, 0, Math.PI, false); s.closePath();
      K.mesh(new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false, curveSegments: 16 }), K.m(c), g, (i - 3) * 1.5, 0, -3.2);
    });
    for (const y of [0.9, 2]) K.box(10.6, 0.34, 0.26, "#935d40", g, 0, y, -3.4);
    const herd = createAnimals(K, g, [{ kind: "bear", size: 1 }, { kind: "rabbit", size: 1.45 }]);
    const stand = (kind, x, z, turn, look) => ({ visible: true, x, y: 0, z, turn, slope: 0, lift: 0.1, pitch: 0, roll: 0, look, graze: 0, up: 0.4, legs: [0.06, -0.1, 0.12, -0.04].map((angle) => ({ angle, length: SPECIES[kind].hip - 0.02 })) });
    herd.draw([stand("bear", 1.9, -0.6, -1.05, -0.2), stand("rabbit", -2.9, 1.6, -1.2, 0.1)], 0, true);
  },

  /** 首頁山頂那台扭蛋機，掉出來一顆 */
  gacha({ K, g }) {
    const M = gachaMachine(K, g, 0, 0), { CY, GR, r, cols } = M, N = 30, rnd = random(11), inside = GR - r - 0.12;
    const pos = Array.from({ length: N }, (_, i) => V(rnd() * 5 - 2.5, CY - 3 + i * 0.2, rnd() * 5 - 2.5));
    for (let it = 0; it < 700; it++) {
      for (const a of pos) a.y -= 0.02;
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const d = pos[j].clone().sub(pos[i]), l = d.length() || 1; if (l < r * 2) { d.multiplyScalar((r * 2 - l) / l / 2); pos[i].sub(d); pos[j].add(d); } }
      for (const a of pos) { const d = a.clone().sub(V(0, CY, 0)); if (d.length() > inside) a.copy(d.setLength(inside)).add(V(0, CY, 0)); }
    }
    const { IT, IB } = M.capsules(N), mm = new THREE.Matrix4();
    pos.forEach((p, i) => { IT.setColorAt(i, new THREE.Color(cols[i % 5])); mm.makeRotationFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)).setPosition(p); IT.setMatrixAt(i, mm); IB.setMatrixAt(i, mm); });
    for (const [c, x, z, turn] of [[GOLD, -8.2, 3.4, 0.5], ["#57ad7b", 7.6, 4.8, -0.4]]) {
      const o = new THREE.Group(), R = 2; o.position.set(x, R, z); o.rotation.set(0.42, 0, turn); g.add(o);
      K.mesh(new THREE.SphereGeometry(R, 40, 16, 0, TAU, 0, UP), K.m(c), o); K.mesh(new THREE.SphereGeometry(R, 40, 16, 0, TAU, UP, UP), K.m("#fffaf0", { right: "#ddd5e6" }), o); K.mesh(new THREE.TorusGeometry(R, 0.1, 8, 48).rotateX(UP), K.m(c), o).castShadow = false;
    }
    return (cam) => M.shineAt(cam.position);
  },

  /** 兩隊 PK 那塊翻頁記分牌 */
  scoreboard({ K, g }) {
    const { m, mesh, rbox, cyl, box } = K, board = { y: 6.6, w: 3.5, h: 5.2 }, top = board.y + board.h / 2, side = 8.9, colors = [flagColor(0), flagColor(1)];
    for (const x of [-side, side]) {
      cyl(0.42, 0.5, top + 1.1, TIMBER, g, x, (top + 1.1) / 2, 0, 20); mesh(new THREE.SphereGeometry(0.62, 24, 16), m(GOLD), g, x, top + 1.5, 0); cyl(0.72, 0.86, 0.8, IRON, g, x, 0.4, 0, 20);
      for (const s of [-1, 1]) box(0.42, 4.4, 0.42, TIMBER, g, x, 1.7, s * 1.35).rotation.x = -s * 0.66;
    }
    cyl(0.2, 0.2, side * 2, IRON, g, 0, top + 0.16, 0, 14).rotation.z = UP;
    rbox(side * 2 + 0.2, board.h + 0.7, 0.36, 0.14, WOOD, g, 0, board.y - 0.25, -0.62);
    for (const s of [-1, 1]) rbox(8.1, 1.15, 1, 0.24, colors[s > 0 ? 1 : 0], g, s * 4.23, board.y - board.h / 2 - 0.75, -0.1);
    rbox(side * 2 + 0.6, 0.42, 1.3, 0.16, TIMBER, g, 0, board.y - board.h / 2 - 1.5, -0.1);
    for (const y of [1, -1]) mesh(new THREE.SphereGeometry(0.42, 20, 14), m(GOLD), g, 0, board.y + y, 0.05);
    [-6.1, -2.35, 2.35, 6.1].forEach((x, i) => {
      rbox(board.w, board.h, 0.3, 0.12, colors[i < 2 ? 0 : 1], g, x, board.y, -0.02);
      const n = word("1208"[i], board.w - 0.3, board.h - 0.3, { color: CREAM, size: 0.9 }); n.position.set(x, board.y, 0.15); g.add(n);
      for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.3, 0.085, 10, 22).rotateY(UP), m(IRON), g, x + s * 0.95, top + 0.14, 0.02);
    });
    g.rotation.y = 0.1;
  },

  /** 奶油色的兩顆骰子，一點是紅的 */
  dice({ K, g }) {
    dieAt(K, g, { top: 6, front: 5, x: -2.5, z: -0.7, s: 4, turn: 0.12 }); dieAt(K, g, { top: 5, front: 1, x: 2.5, z: 1.2, s: 3.3, turn: 0.62 });
  },

  /** 撕開一角的票，後面疊一張還沒撕的 */
  async ichiban({ K, g, scene }) {
    const source = await parseTicket(await (await fetch("/3d_model/ichiban-crayon.glb")).arrayBuffer());
    const put = (color, x, y, z, turn, tilt, torn) => {
      const t = buildTicket(source, color), o = new THREE.Group(); t.group.traverse((n) => { if (!n.isMesh) return; n.castShadow = n.receiveShadow = true; if (n.morphTargetInfluences && n.material.name.startsWith("Ink")) { n.material.color.set("#000000"); n.material.emissive.set("#f0b49c"); } });
      t.peel(torn); if (torn) t.write({ rank: "A賞", name: "全班加分" }, () => {});
      o.add(t.group); o.position.set(x, y, z); o.rotation.set(-0.2, turn, tilt, "YXZ"); g.add(o);
    };
    put(0, 0.5, 3.2, -1.3, 0.14, -0.2, 0); put(1, -0.3, 1.75, 0.5, 0.2, 0.06, 0.72);
    K.rbox(5.6, 0.34, 2.6, 0.14, WOOD, g, 0.2, 0.17, -0.3);
    const rig = ticketLights(); scene.add(rig);
    return (cam) => { rig.quaternion.copy(cam.quaternion); };
  },

  /** 彈珠台的一段彎管：三顆彈珠，一顆已經滾出來 */
  ladder({ K, g }) {
    const { m, mesh, rbox } = K, W = 9.6, H = 7.2, stand = new THREE.Group(); stand.position.set(0, 0.5, 0); stand.rotation.x = -0.1; g.add(stand);
    rbox(W + 1, 0.7, 4.2, 0.3, IRON, g, 0, 0.35, 0.5);
    plate(K, W, H, 0.7, 1, m(RED), stand); const face = plate(K, W - 0.8, H - 0.8, 0.1, 0.7, flat(K, PANEL), stand); face.position.set(0, 0.4, 0.7);
    const path = new THREE.CatmullRomCurve3([[-3.1, 7.7], [-3.1, 5.9], [-2.4, 4.9], [-0.6, 4.5], [1.5, 4.3], [2.7, 3.4], [2.3, 2.3], [0.5, 1.9], [-1.2, 1.5], [-1.9, 0.6]].map(([x, y]) => V(x, y, 1.55)), false, "catmullrom", 0.5);
    const tube = new THREE.TubeGeometry(path, 160, 0.92, 28), veil = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true })), pipe = new THREE.Mesh(tube, glass()); veil.renderOrder = 1; pipe.renderOrder = 2; pipe.castShadow = false; stand.add(veil, pipe);
    // 走過的路留一條顏色
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.getPoints(60).slice(3, 44)), 80, 0.2, 10), flat(K, "#e2583a"), stand).castShadow = false;
    for (const k of [0.02, 0.98]) { const at = path.getPointAt(k), to = path.getTangentAt(k), ring = mesh(new THREE.CylinderGeometry(1.14, 1.14, 0.6, 36, 1, true), m(GOLD, { side: THREE.DoubleSide }), stand, at.x, at.y, at.z); ring.quaternion.setFromUnitVectors(V(0, 1, 0), to); }
    const ball = (x, y, z, c, parent, turn = 0.4) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(turn, 0.3, 0.5); parent.add(o); mesh(new THREE.SphereGeometry(0.78, 36, 26), m(c), o); mesh(new THREE.SphereGeometry(0.79, 36, 6, 0, TAU, Math.PI * 0.42, Math.PI * 0.16), m("#fffaf0"), o).castShadow = false; };
    const a = path.getPointAt(0.3), b = path.getPointAt(0.66); ball(a.x, a.y, a.z, "#02569b", stand, 0.9); ball(b.x, b.y, b.z, RED, stand, 0.5); ball(2.4, 1.48, 3, GOLD, g);
    g.rotation.y = 0.1;
  },

  /** 遊戲裡的大眼睛卡背，旁邊是翻開的一對 */
  memory({ K, g }) {
    const { m, mesh } = K, W = 3.8, H = 5;
    const card = (x, z, turn, tilt, mat, paint) => {
      const o = new THREE.Group(), body = new THREE.Group(); o.position.set(x, 0, z); o.rotation.y = turn; g.add(o); o.add(body); body.rotation.set(-0.16, 0, tilt); body.position.y = (Math.abs(Math.sin(tilt)) * W) / 2;
      plate(K, W, H, 0.3, 0.42, mat, body); const front = new THREE.Group(); front.position.set(0, H / 2, 0.31); body.add(front); paint(front);
    };
    const round = (r, sy, c, x, y, z, to, d = 0.05) => mesh(new THREE.CylinderGeometry(r, r, d, 48).rotateX(UP).scale(1, sy, 1), flat(K, c), to, x, y, z);
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.66 : 1.36, a = UP + (i / 10) * TAU; star[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } star.closePath();
    const open = (to) => { mesh(K.slab(W - 0.5, H - 0.5, 0.02, 0.3).rotateX(UP), flat(K, "#ffffff"), to, 0, 0, 0).castShadow = false; mesh(new THREE.ExtrudeGeometry(star, { depth: 0.16, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.08, bevelSegments: 4 }), m("#f2b632", { top: "#ffd15c" }), to, 0, 0, 0.06); };
    const face = m(CREAM, { top: "#fffaf0", right: "#dcc9a6" });
    card(2.5, -1.9, 0.04, -0.12, face, open); card(0.75, 0, 0.12, 0.04, face, open);
    card(-2.2, 1.7, 0.22, 0, m("#15151a", { top: "#3a3a44", right: "#08080b" }), (to) => { for (const s of [-1, 1]) { round(0.62, 1.32, "#fffaf0", s * 0.78, 0.35, 0.03, to); round(0.31, 1, "#0d0d0d", s * 0.78 + 0.05, 0.35, 0.07, to); } });
  },

  /** 棋盤的一角：起點、幾格地、房子、卡皮巴拉棋子和骰子 */
  async monopoly({ K, g }) {
    const { m, mesh, slab, box, cyl } = K, T = 3.5, sheet = await image(ATLAS_SRC);
    mesh(slab(T * 4 + 0.6, T * 4 + 0.6, 0.7, 1.2), m("#e9dfc8", { top: "#f6efdf" }), g, 0, 0, 0); mesh(slab(T * 3 + 0.1, T * 3 + 0.1, 0.36, 0.5), m(GRASS, { top: "#86cfaa" }), g, -T / 2, 0.7, -T / 2);
    const cells = [["start", 1.5, 1.5, GOLD], ["01", 0.5, 1.5, RED, "馬祖"], ["02", -0.5, 1.5, "#02569b", "野柳"], ["chance", -1.5, 1.5, "#2c7a4b"], ["24", 1.5, 0.5, RED, "三峽"], ["01x", 1.5, -0.5, "#02569b", "台北"], ["fate", 1.5, -1.5, "#2c7a4b"]];
    for (const [key, x, z, back, name] of cells) {
      const o = new THREE.Group(); o.position.set(x * T, 0.95, z * T); g.add(o); K.rbox(3.24, 0.5, 3.24, 0.14, back, o, 0, 0, 0);
      const map = canvasMap(512, 512, (c) => { c.fillStyle = key === "chance" ? "#02569b" : key === "fate" ? "#cb2108" : "#fffdf6"; c.fillRect(0, 0, 512, 512); const size = name ? 350 : 460; stamp(c, sheet, key, 256 - size / 2, name ? 146 : 26, size); if (name) { c.fillStyle = INK; c.font = `900 130px ${FAMILY}`; c.textAlign = "center"; c.fillText(name, 256, 130); } });
      const f = new THREE.Mesh(new THREE.PlaneGeometry(3.06, 3.06).rotateX(-UP), new THREE.MeshLambertMaterial({ map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.55 })); f.position.y = 0.256; f.receiveShadow = true; o.add(f);
    }
    const house = (x, z, c, turn, s) => { const h = new THREE.Group(); h.position.set(x, 1.06, z); h.rotation.y = turn; h.scale.setScalar(s); g.add(h); box(1.7, 1.2, 1.4, CREAM, h, 0, 0.6, 0); mesh(new THREE.CylinderGeometry(1, 1, 1.95, 3).rotateZ(UP).rotateX(-UP).scale(1, 0.66, 1), m(c), h, 0, 1.52, 0); box(0.4, 0.66, 0.05, "#4a3028", h, 0, 0.33, 0.71); for (const s of [-1, 1]) box(0.32, 0.32, 0.05, "#7fc4e8", h, s * 0.52, 0.72, 0.71); };
    house(-4.4, -3.2, "#3f6fc4", 0.25, 2.2); house(0.3, -4, RED, 0.1, 2.7);
    const token = new THREE.Group(); token.position.set(T * 1.5, 1.2, T * 1.5); token.rotation.y = 0.3; token.scale.setScalar(1.5); g.add(token);
    cyl(1, 1.1, 0.3, "#cb2108", token, 0, 0.15, 0, 36); cyl(1.4, 1.4, 0.3, "#cb2108", token, 0, 1.75, 0, 48).rotation.x = UP;
    const badge = new THREE.Mesh(new THREE.CircleGeometry(1.2, 48), new THREE.MeshBasicMaterial({ map: canvasMap(384, 384, (c) => { c.fillStyle = "#fffdf6"; c.arc(192, 192, 192, 0, 7); c.fill(); stamp(c, sheet, "character/capybara", 40, 40, 304); }) })); badge.position.set(0, 1.75, 0.16); token.add(badge);
    dieAt(K, g, { top: 5, front: 1, x: -1.9, z: 1, s: 2.6, y: 1.06, turn: 0.5 });
  },

  /** 藍塔和紅塔，腳下各佔一片地 */
  "quiz-territory"({ K, g }) {
    const { m, mesh, slab } = K, C = 2.6, paint = (t) => m(t.main, { top: t.light, right: t.dark });
    for (let x = 0; x < 6; x++) for (let z = 0; z < 3; z++) mesh(slab(C - 0.2, C - 0.2, 0.8, 0.42), paint(x < [4, 3, 2][z] ? TEAM.left : TEAM.right), g, (x - 2.5) * C, 0, (z - 1) * C);
    const tower = (team, x, z, turn) => {
      const t = new THREE.Group(), stone = m("#efe6d2", { top: "#fbf5e8", right: "#d4c7aa" }), cloth = paint(team), dark = m("#4a3028"); t.position.set(x, 0.8, z); t.rotation.y = turn; t.scale.setScalar(1.75); g.add(t);
      const add = (geo, mat, a, b, c) => mesh(geo, mat, t, a, b, c);
      add(new THREE.CylinderGeometry(1.15, 1.3, 0.5, 36), stone, 0, 0.25, 0); add(new THREE.CylinderGeometry(0.9, 1, 3, 36), stone, 0, 1.9, 0); add(new THREE.CylinderGeometry(1.02, 1.02, 0.2, 36), stone, 0, 3.4, 0);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; add(new THREE.BoxGeometry(0.34, 0.36, 0.34), stone, Math.cos(a) * 0.95, 3.55, Math.sin(a) * 0.95); }
      add(new THREE.ConeGeometry(0.98, 1.8, 36), cloth, 0, 4.55, 0); add(new THREE.BoxGeometry(0.6, 0.9, 0.1), dark, 0, 0.85, 0.98); add(new THREE.BoxGeometry(0.3, 0.42, 0.1), dark, 0, 2.4, 0.92);
      K.cyl(0.05, 0.05, 0.9, IRON, t, 0, 5.8, 0, 10); add(new THREE.BoxGeometry(0.9, 0.52, 0.06), cloth, 0.47, 5.98, 0);
    };
    tower(TEAM.left, -C * 1.5, -0.4, 0.3); tower(TEAM.right, C * 1.5, 0.4, 0.2);
  },

  /** 火車頭停在一段鐵軌上 */
  "rail-rush"({ K, g }) {
    const o = new THREE.Group(); g.add(o); o.rotation.y = -0.42;
    for (let i = 0; i < 6; i++) K.rbox(0.13, 0.07, 0.84, 0.03, TIMBER, o, (i - 2.5) * 0.25, 0.035, 0);
    for (const z of [-0.3, 0.3]) K.rbox(1.62, 0.07, 0.08, 0.02, IRON, o, 0, 0.105, z);
    const [engine, ...rest] = toyTrain(K, o); rest.forEach((c) => c.removeFromParent()); engine.position.y = 0;
    for (const [x, y, z, r] of [[0.25, 1.31, 0, 0.11], [0.07, 1.42, 0.02, 0.15], [-0.2, 1.5, -0.02, 0.2]]) K.mesh(new THREE.SphereGeometry(r, 28, 20), K.m("#ffffff", { top: "#ffffff", right: "#dfe3ec" }), o, x, y, z).castShadow = false;
  },

  /** 終點的山岳巨人，已經醒來 */
  "quiz-quest"({ K, g }) {
    const root = new THREE.Group(); g.add(root); guardian("giant", K, root).pose(1, 0.4, 0.5); root.rotation.y = 0.12;
  },

  /** 兩隊的棋：紅圈站著、藍叉靠著它 */
  "quiz-morris"({ K, g }) {
    const { m, mesh, rbox } = K, red = m(RED, { top: "#f07a52", right: "#b8432b" }), blue = m("#3f78c9", { top: "#5d93dd", right: "#2d5a9e" });
    const ring = mesh(new THREE.TorusGeometry(2.3, 0.86, 32, 96), red, g, -2.7, 3.16, -0.8); ring.rotation.y = 0.14;
    const cross = new THREE.Group(); cross.position.set(3.2, 2.86, 1.1); cross.rotation.set(-0.12, 0.2, 0); g.add(cross);
    for (const s of [-1, 1]) { const bar = rbox(7, 1.7, 1.7, 0.56, "#3f78c9", cross, 0, 0, s * 0.01); bar.material = blue; bar.rotation.z = (s * Math.PI) / 4; }
  },

  /** 石台上三塊石頭：答案在 1 和 100 之間 */
  "ultimate-password"({ K, g }) {
    const { m, mesh, rbox, slab } = K, sand = m("#d8c8a6", { top: "#f4ead0", right: "#c2b08c" }), deep = m("#c9b791", { top: "#e6d8b8", right: "#ae9b76" }), face = m("#998f7e", { top: "#b3aa99", right: "#82796a" }), rune = flat(K, "#7a7162");
    rbox(14.4, 0.8, 8.2, 0.24, "#c9b791", g, 0, 0.4, 0).material = deep; rbox(13, 1, 6.8, 0.24, "#d8c8a6", g, 0, 1.2, 0).material = sand; rbox(12, 0.9, 5.8, 0.2, "#998f7e", g, 0, 2, 0).material = face;
    for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(11.2, 0.03, 0.14), rune, g, 0, 2.46, s * 2.5).castShadow = false; mesh(new THREE.BoxGeometry(0.14, 0.03, 5), rune, g, s * 5.55, 2.46, 0).castShadow = false; }
    const block = (text, x, z, s, turn, colors, ink, size) => { const o = new THREE.Group(); o.position.set(x, 2.45, z); o.rotation.y = turn; g.add(o); rbox(s, s, s * 0.8, s * 0.14, colors[0], o, 0, s / 2, 0).material = m(colors[0], { top: colors[1], right: colors[2] }); const w = word(text, s * 0.92, s * 0.92, { color: ink, size }); w.position.set(0, s / 2, s * 0.4 + 0.02); o.add(w); };
    const stone = ["#56637a", "#7a89a3", "#445066"];
    mesh(slab(4.6, 4.2, 0.06, 0.6), flat(K, "#ffe08a"), g, 0, 2.45, 0).castShadow = false;
    block("?", 0, 0.1, 4.2, 0.1, [GOLD, "#ffd970", "#d39c2c"], "#4a3028", 0.86); block("1", -4.2, 0.7, 2.5, 0.22, stone, CREAM, 0.8); block("100", 4.2, 0.7, 2.5, 0.02, stone, CREAM, 0.54);
  },

  /** 題庫（「我的教材」空白時的圖，不是單元）：分好類的題目卡收在盒子裡，抽出一張靠在前面 */
  "question-bank"({ K, g }) {
    const { m, mesh, rbox, slab } = K, paper = m(CREAM, { top: "#fffaf0", right: "#dcc9a6" }), blue = m("#3f6fc4", { top: "#6a94dc", right: "#2f559b" });
    const box = new THREE.Group(); box.position.set(-1.3, 0, -1); box.rotation.y = 0.18; g.add(box);
    // 盒子：底、左右、背板高，前板矮，看得到裡面的卡片
    for (const [w, h, d, x, y, z] of [[9.4, 0.5, 6, 0, 0.25, 0], [0.5, 3.6, 6, -4.45, 1.8, 0], [0.5, 3.6, 6, 4.45, 1.8, 0], [9.4, 3.6, 0.5, 0, 1.8, -2.75], [9.4, 2.9, 0.5, 0, 1.45, 2.75]]) rbox(w, h, d, 0.18, "#3f6fc4", box, x, y, z).material = blue;
    mesh(slab(3.4, 1.3, 0.06, 0.24).rotateX(UP), paper, box, -1.9, 1.5, 3.02).castShadow = false;
    // 一類一張分隔卡，標籤由左到右錯開
    [["#5fae8c", "#7cc6a3", "#468a6d"], [GOLD, "#ffd970", "#d39c2c"], [RED, "#f07a5e", "#b8432b"]].forEach(([main, top, right], n) => {
      const z = -2.1 + n * 1.6, mat = m(main, { top, right }), lean = -0.1;
      for (const [dz, h] of [[0.55, 3.95], [0.9, 3.75], [1.25, 3.55]]) { const c = new THREE.Group(); c.position.set(0, 0.5, z + dz); c.rotation.x = lean; box.add(c); plate(K, 7.7, h - n * 0.25, 0.14, 0.3, paper, c); }
      const c = new THREE.Group(); c.position.set(0, 0.5, z + 0.16); c.rotation.x = lean; box.add(c);
      plate(K, 7.9, 4.5 - n * 0.25, 0.16, 0.3, mat, c); const tab = plate(K, 2, 1.5, 0.16, 0.34, mat, c); tab.position.set(-2.8 + n * 2.1, 4 - n * 0.25, 0);
    });
    const card = new THREE.Group(); card.position.set(3.9, 0, 3.5); card.rotation.set(-0.2, 0.1, 0, "YXZ"); g.add(card);
    plate(K, 4.9, 6.2, 0.32, 0.55, paper, card);
    const on = (w, h, c, x, y, d = 0.1) => { const o = mesh(slab(w, h, d, Math.min(w, h) * 0.32).rotateX(UP), flat(K, c), card, x, y, 0.36); o.castShadow = false; return o; };
    on(4.1, 2.9, GOLD, 0, 4.2); const mark = word("?", 2.7, 2.7, { color: "#4a3028", size: 0.9 }); mark.position.set(0, 4.2, 0.5); card.add(mark);
    on(4.1, 0.95, "#7cc6a3", 0, 1.95); on(4.1, 0.95, "#e9dcc2", 0, 0.8);
    // 勾勾：答對的那一個選項
    for (const [w, x, y, r] of [[0.42, -1.5, 1.86, -0.8], [0.74, -1.17, 1.98, 0.8]]) { const o = mesh(new THREE.BoxGeometry(w, 0.17, 0.06), flat(K, "#fffaf0"), card, x, y, 0.52); o.rotation.z = r; o.castShadow = false; }
  },

  /** 名單（「我的教材」空白時的圖，不是單元）：點名板夾著一張名單，前面躺一枝鉛筆 */
  "class-roster"({ K, g }) {
    const { m, mesh, slab } = K, paper = m(CREAM, { top: "#fffaf0", right: "#dcc9a6" }), iron = m(IRON, { top: "#5b678a", right: "#262f47" });
    const board = new THREE.Group(); board.rotation.set(-0.2, 0.12, 0, "YXZ"); g.add(board);
    plate(K, 7.4, 9, 0.4, 0.6, m("#3f6fc4", { top: "#6a94dc", right: "#2f559b" }), board);
    const sheet = plate(K, 6.4, 7.6, 0.12, 0.3, paper, board); sheet.position.set(0, 0.45, 0.4);
    const on = (w, h, r, c, x, y, z = 0.55) => { const o = mesh(slab(w, h, 0.08, r).rotateX(UP), typeof c === "string" ? flat(K, c) : c, board, x, y, z); o.castShadow = false; return o; };
    // 夾子
    plate(K, 3.4, 1.1, 0.5, 0.3, iron, board).position.set(0, 7.95, 0.46); plate(K, 1.5, 0.9, 0.4, 0.4, iron, board).position.set(0, 8.75, 0.3);
    // 一列一位學生：頭像、名字、到了就打勾
    [["#5fae8c", 2.5, 1], [GOLD, 2, 1], [RED, 2.7, 1], ["#6a94dc", 2.2, 0]].forEach(([c, w, here], n) => {
      const y = 6.65 - n * 1.6;
      on(1.24, 1.24, 0.6, c, -2.2, y); on(0.42, 0.42, 0.2, "#fffaf0", -2.2, y + 0.2, 0.62); on(0.78, 0.36, 0.17, "#fffaf0", -2.2, y - 0.24, 0.62);
      on(w, 0.44, 0.2, "#d8c6a4", -1.2 + w / 2, y);
      on(1.02, 1.02, 0.28, here ? "#7cc6a3" : "#e9dcc2", 2.35, y);
      if (here) for (const [l, x, dy, r] of [[0.32, 2.16, -0.07, -0.8], [0.6, 2.42, 0.04, 0.8]]) { const o = mesh(new THREE.BoxGeometry(l, 0.15, 0.06), flat(K, "#fffaf0"), board, x, y + dy, 0.68); o.rotation.z = r; o.castShadow = false; }
    });
    // 鉛筆：六角筆身、木頭、筆芯、鐵環、橡皮擦
    const pencil = new THREE.Group(); pencil.position.set(3.6, 0.42, 2.7); pencil.rotation.set(0, 0.75, UP, "YXZ"); g.add(pencil);
    const part = (r1, r2, h, y, mat, sides = 6) => mesh(new THREE.CylinderGeometry(r1, r2, h, sides), mat, pencil, 0, y, 0);
    part(0.42, 0.42, 4.4, 0, m(GOLD, { top: "#ffd970", right: "#d39c2c" })); part(0.14, 0.42, 0.85, 2.62, m("#f3d3a4", { top: "#fbe4c2", right: "#d3ab74" }), 24); part(0.01, 0.14, 0.3, 3.19, iron, 24);
    part(0.45, 0.45, 0.4, -2.38, m("#c9cfda", { top: "#eef1f6", right: "#98a2b5" }), 24); part(0.42, 0.42, 0.55, -2.84, m(RED, { top: "#f07a5e", right: "#b8432b" }), 24);
  },

  /** 課程（「我的教材」空白時的圖，不是單元）：立在木架上的小黑板，粉筆畫了一盤圈圈叉叉，溝槽裡有粉筆和板擦 */
  "lesson-plan"({ K, g }) {
    const { m, mesh, rbox } = K, wood = m(WOOD, { top: "#e0a877", right: "#94613d" }), dark = m(TIMBER, { top: "#c58a5f", right: "#7d5335" });
    // 腳：前面兩支、後面一支撐著
    const leg = (x0, z0, x1, y1, z1) => { const a = V(x0, 0, z0), b = V(x1, y1, z1), o = mesh(new THREE.BoxGeometry(0.42, a.distanceTo(b), 0.42), dark, g); o.position.copy(a).lerp(b, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); };
    leg(-4.2, 1.6, -2.4, 9.6, -0.75); leg(4.2, 1.6, 2.4, 9.6, -0.75); leg(0, -4.4, 0, 9.4, -1);
    const board = new THREE.Group(); board.position.set(0, 1.9, 1.2); board.rotation.x = -0.2; g.add(board);
    const w = 10.6, h = 7, t = 0.62;
    mesh(new THREE.BoxGeometry(w - 0.4, h - 0.4, 0.3), flat(K, "#3f7d68"), board, 0, h / 2, 0);
    for (const y of [t / 2, h - t / 2]) rbox(w, t, 0.7, 0.16, WOOD, board, 0, y, 0.08).material = wood;
    for (const x of [t / 2 - w / 2, w / 2 - t / 2]) rbox(t, h, 0.7, 0.16, WOOD, board, x, h / 2, 0.08).material = wood;
    // 粉筆畫：九宮格、三個圈連成一線、兩個叉，右邊兩行字
    const chalk = (c = "#fff3dc") => flat(K, c), mark = (o) => { o.castShadow = false; return o; };
    const line = (l, x, y, r, c, thick = 0.16) => { const o = mark(mesh(new THREE.CapsuleGeometry(thick / 2, l, 4, 10), chalk(c), board, x, y, 0.2)); o.rotation.z = r; };
    const cx = -2.1, cy = 3.5, u = 1.62;
    for (const d of [-0.5, 0.5]) { line(u * 2.7, cx + d * u, cy, 0); line(u * 2.7, cx, cy + d * u, UP); }
    for (const n of [-1, 0, 1]) mark(mesh(new THREE.TorusGeometry(0.44, 0.1, 10, 40), chalk("#ffd970"), board, cx + n * u, cy - n * u, 0.2));
    for (const [a, b] of [[1, 1], [-1, 0]]) for (const r of [0.8, -0.8]) line(0.92, cx + a * u, cy + b * u, r, "#ff9d85", 0.2);
    line(2.6, 2.75, 4.75, UP, undefined, 0.2); line(1.9, 2.4, 3.9, UP, undefined, 0.2); line(2.3, 2.6, 3.05, UP, undefined, 0.2);
    // 溝槽、粉筆、板擦
    rbox(w * 0.96, 0.3, 1.1, 0.12, WOOD, board, 0, 0.12, 0.8).material = wood;
    for (const [x, c, l] of [[-3.4, "#fffaf0", 1.2], [-1.6, "#ffd970", 0.9]]) mesh(new THREE.CylinderGeometry(0.17, 0.17, l, 20).rotateZ(UP), m(c), board, x, 0.44, 0.85);
    rbox(1.9, 0.5, 0.72, 0.12, "#3f6fc4", board, 2.9, 0.68, 0.85); rbox(1.9, 0.26, 0.72, 0.08, CREAM, board, 2.9, 0.38, 0.85);
  },

  /** 金框裡的百元鈔，前面立著 50 元和 10 元 */
  "coin-introduction"({ K, P, g, redraw, picture }) {
    const { m, mesh, rbox, box } = K, mint = moneyMint({ P, picture, redraw }), w = 7.7, h = 4.4, gold = m("#f2b632", { top: "#ffd970", right: "#c98f22" }), deep = m("#d39c2c", { top: "#e6b246", right: "#a87619" });
    const frame = new THREE.Group(); frame.position.set(0, 0.9, -0.6); frame.rotation.x = -0.12; g.add(frame);
    box(w, h, 0.1, "#fffaf0", frame, 0, h / 2, 0);
    // 斜接的框：外圈一層、內圈一道深色的線
    for (const [t, d, mat, out] of [[0.72, 0.62, gold, 0.72], [0.22, 0.44, deep, 0.16]]) {
      const W = w / 2 + out, H = h / 2 + out, s = new THREE.Shape(), hole = new THREE.Path();
      s.moveTo(-W, -H); s.lineTo(W, -H); s.lineTo(W, H); s.lineTo(-W, H); s.closePath(); const a = W - t, b = H - t; hole.moveTo(-a, -b); hole.lineTo(-a, b); hole.lineTo(a, b); hole.lineTo(a, -b); hole.closePath(); s.holes.push(hole);
      mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.12, bevelSegments: 3 }).translate(0, h / 2, -0.12), mat, frame);
    }
    const bill = mint.take(100); bill.position.set(0, h / 2, 0.06); frame.add(bill);
    rbox(10.6, 0.5, 4.4, 0.2, "#22355c", g, 0, 0.25, 0.7);
    standing(mint, g, 50, -2.5, 1.9, { s: 0.6, turn: 0.2, y: 0.5 }); standing(mint, g, 10, 0.1, 2.1, { s: 0.6, turn: 0.2, y: 0.5 });
    g.rotation.y = 0.16;
  },

  /** 天平：左邊一枚 10 元，右邊兩枚 5 元，一樣重 */
  "coin-equivalent"({ K, P, g, redraw, picture }) {
    const { m, mesh, slab, cyl, rbox } = K, mint = moneyMint({ P, picture, redraw }), ball = (r, c, o, x, y, z) => mesh(new THREE.SphereGeometry(r, 24, 16), m(c), o, x, y, z);
    mesh(slab(4.4, 3.4, 0.6, 0.9), m(TIMBER), g, 0, 0, 0); mesh(slab(3.4, 2.5, 0.4, 0.7), m(WOOD), g, 0, 0.6, 0);
    mesh(new THREE.LatheGeometry([[0, 0], [0.76, 0], [0.7, 0.2], [0.42, 0.5], [0.32, 1], [0.28, 4], [0.44, 4.25], [0.44, 4.5], [0, 4.5]].map(([r, y]) => new THREE.Vector2(r, y)), 32), m(IRON), g, 0, 1, 0);
    cyl(0.46, 0.46, 0.18, GOLD, g, 0, 2, 0, 28); cyl(0.4, 0.4, 0.18, GOLD, g, 0, 4.9, 0, 28);
    const top = 5.7; rbox(8.2, 0.44, 0.5, 0.18, RED, g, 0, top, 0); ball(0.5, GOLD, g, 0, top + 0.5, 0); ball(0.42, GOLD, g, 0, top, 0.16);
    for (const s of [-1, 1]) {
      const pan = new THREE.Group(); pan.position.set(s * 3.75, top, 0); g.add(pan); ball(0.26, GOLD, pan, 0, 0, 0);
      for (const [x, z] of [[-1.5, 0.5], [1.5, 0.5], [0, -1.55]]) { const a = V(0, -0.1, 0), b = V(x, -3.6, z), way = b.clone().sub(a), rod = cyl(0.06, 0.06, way.length(), IRON, pan, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, 8); rod.quaternion.setFromUnitVectors(V(0, 1, 0), way.normalize()); }
      cyl(1.8, 1, 0.55, STONE, pan, 0, -3.95, 0, 44); cyl(1.92, 1.86, 0.24, STONE_TOP, pan, 0, -3.6, 0, 44);
      if (s < 0) standing(mint, pan, 10, 0, 0.35, { s: 0.74, turn: 0.2, lean: 0.24, y: -3.48 });
      else { standing(mint, pan, 5, -0.72, 0.62, { s: 0.58, turn: 0.2, lean: 0.24, y: -3.48 }); standing(mint, pan, 5, 0.78, 0.05, { s: 0.58, turn: 0.2, lean: 0.24, y: -3.48 }); }
    }
    g.rotation.y = 0.08;
  },

  /** 小豬撲滿和要數的零錢 */
  "coin-value"({ K, P, g, redraw, picture }) {
    const mint = moneyMint({ P, picture, redraw }), pig = piggy(K); pig.g.position.set(1.7, 0, -1); pig.g.rotation.y = -0.12; g.add(pig.g);
    standing(mint, g, 50, -3.1, 0.6, { s: 0.92, turn: 0.3 }); standing(mint, g, 10, -1.7, 3.1, { s: 0.88, turn: 0.26 });
    lying(mint, g, 5, 1.6, 0, 3.9, { s: 0.8, turn: 0.4 }); lying(mint, g, 1, 4.3, 0, 3.1, { s: 0.8, turn: -0.2 });
    // 正要投進去的那枚
    const drop = mint.take(10); drop.scale.setScalar(0.62); drop.position.set(1.72, 5.7, -1.35); drop.rotation.set(0, UP - 0.55, 0.2); g.add(drop);
  },

  /** 裝滿的紅色購物籃 */
  "coin-buy"({ K, g }) {
    const cart = basket(K, () => {}); cart.write(85); g.add(cart.g);
    const put = (id, x, y, z, s, turn = 0, tilt = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(0, turn, tilt); o.scale.setScalar(s); o.add(buildProduct(K, id)); g.add(o); };
    put("bottle", -2.7, 0.3, -0.5, 1.25, 0.2, 0.08); put("croissant", -0.9, 1.05, -0.5, 1.05, 0.2, 0.3); put("apple", 0.65, 0.9, 0.35, 0.86); put("lemon", -1.35, 0.85, 0.75, 0.72, 0.4); put("cola", 2.4, 0.3, -0.3, 1.1, 0.1, -0.1); put("hamburger", 1, 1.2, -0.85, 0.95);
    g.rotation.y = 0.14;
  },

  /** 抽屜拉開的收銀機，旁邊是要找的錢 */
  "coin-change"({ K, P, g, redraw, picture }) {
    const mint = moneyMint({ P, picture, redraw }), total = screen(4.4, 1.62, picture, redraw), till = register(K, total); total.write(35); till.drawer.position.z = 1.5; till.g.rotation.y = 0.12; till.g.position.set(-0.6, 0, -0.6); g.add(till.g);
    [[10, -1.62], [5, -0.74], [1, 0.14], [10, 1.02], [50, 1.9]].forEach(([v, x], i) => { for (let k = 0; k < 2; k++) lying(mint, till.drawer, v, x - 0.14, -0.06 + k * 0.08, 0.95 + 0.02 * i, { s: 0.24, turn: i }); });
    standing(mint, g, 10, 4.9, 1, { s: 0.74, turn: 0.2 }); standing(mint, g, 5, 4.1, 2.7, { s: 0.74, turn: 0.22 });
  },

  /** 讀時鐘那座鐘塔，十點十分 */
  "clock-current-time"({ K, g, redraw, picture }) {
    const none = { person() {}, sheep() {}, duck() {} }, team = { stone: STONE, stoneTop: STONE_TOP };
    const place = clockPlace({ K, g, F: none, theme: { teams: { red: team }, people: {} }, still: true, redraw, picture });
    place.set({ hour: 10, minute: 10, minutes: false, dragging: false }); place.tick(0, 0);
    // 只留塔：廣場上的路燈、長椅與最頂上的旗子不要，鐘面才夠大
    for (const o of [...g.children]) { const mid = new THREE.Box3().setFromObject(o).getCenter(V(0, 0, 0)); if (Math.abs(mid.x) > 9.6 || mid.y > 29.4) g.remove(o); }
  },

  /** 排成方陣的羊：三排、一排三隻 */
  multiplication({ K, g }) {
    const { m, mesh, slab } = K, C = 5, herd = folk(K, g);
    mesh(slab(C * 3 + 0.8, C * 3 + 0.8, 0.9, 1.6), m(GRASS, { top: GRASS_TOP }), g, 0, 0, 0);
    for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) { mesh(slab(C - 0.5, C - 0.5, 0.14, 0.8), m("#a5dbbd", { top: "#a5dbbd" }), g, (x - 1) * C, 0.9, (z - 1) * C).castShadow = false; herd.sheep([(x - 1) * C, 1.04, (z - 1) * C], -1.05, { size: 1.05 }); }
    herd.build();
  },

  /** 沒有網路：前面的鐵軌缺一段，火車停下來等 */
  offline({ K, g }) {
    const o = new THREE.Group(); g.add(o); o.rotation.y = -0.3;
    const track = (from, n) => {
      for (let i = 0; i < n; i++) K.rbox(0.13, 0.07, 0.84, 0.03, TIMBER, o, from + 0.125 + i * 0.25, 0.235, 0);
      for (const z of [-0.3, 0.3]) K.rbox(n * 0.25, 0.07, 0.08, 0.02, IRON, o, from + n * 0.125, 0.305, z);
    };
    // 兩塊地，中間斷開
    for (const [x, w] of [[-0.95, 2.3], [1.72, 1.2]]) K.mesh(K.slab(w, 1.7, 0.2, 0.32), K.m(GRASS, { top: GRASS_TOP }), o, x, 0, 0);
    track(-2.08, 9); track(1.13, 4);
    const [engine, car] = toyTrain(K, o).map((c, i) => (i > 1 ? c.removeFromParent() : c)); engine.position.set(-0.55, 0.2, 0); car.position.set(-1.53, 0.2, 0);
    K.rbox(0.08, 0.1, 0.1, 0.02, IRON, o, -1.06, 0.62, 0);
  },

  /** 頁面沒有載入完整：拼圖少一片，那一片掉在前面 */
  "broken-page"({ K, g }) {
    const { m, mesh } = K, S = 2.6, R = 0.42;
    // 一片：四邊依序是下、右、上、左，1 凸、-1 凹、0 平
    const piece = (sides, c, parent) => {
      const s = new THREE.Shape(), at = (k, u, v) => { const [a, b] = [u - S / 2, -S / 2 - v], r = (k * Math.PI) / 2; return [a * Math.cos(r) - b * Math.sin(r), a * Math.sin(r) + b * Math.cos(r)]; };
      s.moveTo(...at(0, 0, 0));
      sides.forEach((way, k) => {
        if (way) for (let i = 0; i <= 24; i++) { const t = -0.25 * Math.PI + (i / 24) * 1.5 * Math.PI; s.lineTo(...at(k, S / 2 - Math.cos(t) * R, way * (Math.sin(t) * R + R * 0.68))); }
        s.lineTo(...at(k, S, 0));
      });
      return mesh(new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 12 }), m(c), parent);
    };
    const board = new THREE.Group(); board.rotation.x = -0.16; board.position.set(-0.8, 0.05, -0.8); g.add(board);
    piece([0, 1, 1, 0], "#3f6fc4", board).position.set(-S / 2, S / 2, 0);
    piece([0, 0, -1, -1], GOLD, board).position.set(S / 2, S / 2, 0);
    piece([-1, 1, 0, 0], RED, board).position.set(-S / 2, S * 1.5, 0);
    // 缺的那一片躺在右前方
    const lost = piece([1, 0, 0, -1], GRASS, g); lost.rotation.set(-UP, 0, 0.35); lost.position.set(3.4, 0.1, 2.2);
  },

  /** 找不到這一頁：岔路口的路牌，迷路的羊 */
  "not-found"({ K, g }) {
    const { m, mesh, slab, cyl } = K, herd = folk(K, g);
    mesh(slab(12.4, 7.4, 0.8, 2.6), m(GRASS, { top: GRASS_TOP }), g, 0, 0, 0);
    cyl(0.34, 0.38, 10.4, TIMBER, g, -1.4, 6, -0.6, 24); mesh(new THREE.SphereGeometry(0.52, 24, 16), m(GOLD), g, -1.4, 11.3, -0.6);
    // 兩塊箭頭牌，一左一右
    const arrow = (y, way, c, text, turn) => {
      const o = new THREE.Group(), s = new THREE.Shape(), w = 2.9, h = 1.06; o.position.set(-1.4, y, 0); o.rotation.set(0, turn, way * 0.05); g.add(o);
      s.moveTo(-way * w, -h); s.lineTo(way * (w - 0.5), -h); s.lineTo(way * (w + 0.8), 0); s.lineTo(way * (w - 0.5), h); s.lineTo(-way * w, h); s.closePath();
      mesh(new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 3 }), m(c), o);
      const t = word(text, 2, 1.7, { color: "#fffaf0", size: 0.95 }); t.position.z = 0.53; o.add(t);
    };
    arrow(9.2, 1, RED, "?", -0.06); arrow(6.4, -1, "#3f6fc4", "?", 0.1);
    herd.sheep([3.1, 0.8, 1.3], -1.05, { size: 1.5 }); herd.build();
  },

  /** 改名通知（components/home/RenamedNotice.tsx）：首頁那種浮島，三個新遊戲的主角都在 */
  "new-games"({ K, g }) {
    const { m, mesh, rbox, slab } = K, W = 18, D = 14.5, H = 2.6, S = 3;
    mesh(slab(W, D, H, 1.5), m("#a66a4a"), g, 0, 0, 0); mesh(slab(W + 0.1, D + 0.1, 0.6, 1.55), m(GRASS, { top: GRASS_TOP }), g, 0, H - 0.1, 0);
    const Y = H + 0.5, tile = 3, top = Y + 0.02;
    for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) if ((i + k) % 2 && !((i === 0 || i === 5) && (k === 0 || k === 3))) mesh(new THREE.BoxGeometry(tile, 0.04, tile), flat(K, "#8ad4ae"), g, (i - 2.5) * tile, Y, (k - 1.5) * tile - 0.6).castShadow = false;
    // 依寬度縮放，腳踩在草地上
    const place = (build, w, x, z, turn = 0) => {
      const o = new THREE.Group(), inner = new THREE.Group(); o.add(inner); g.add(o); build(inner);
      const b = new THREE.Box3().setFromObject(inner), size = b.getSize(V(0, 0, 0)), mid = b.getCenter(V(0, 0, 0));
      inner.position.set(-mid.x, -b.min.y, -mid.z); o.scale.setScalar(w / size.x); o.position.set(x, top, z); o.rotation.y = turn;
    };
    place((to) => to.add(homeCastle(K, { stoneTop: "#f9e3c3", M: { stonePlain: m("#efd3a3", { top: "#f9e3c3" }), roof: m(RED, { top: "#ef7352" }), flag: m(RED) } })), 9.2, -3.3, -2.2, 0.12);
    place((to) => COVERS["quiz-quest"]({ K, g: to }), 7.8, 5, -2.4, -0.05);
    // 鐵軌沿著前緣橫過整座島
    const line = new THREE.Group(); line.position.set(0, top, 4.9); line.scale.setScalar(S); g.add(line);
    for (let x = -2.88; x < 2.95; x += 0.25) rbox(0.13, 0.07, 0.84, 0.03, TIMBER, line, x, 0.04, 0);
    for (const z of [-0.3, 0.3]) rbox(5.96, 0.07, 0.08, 0.02, IRON, line, 0, 0.11, z);
    const cars = toyTrain(K, line); cars.forEach((c, i) => c.position.set(2.1 - i * 1.04, 0, 0));
    for (const x of [1.58, 0.54]) rbox(0.16, 0.08, 0.1, 0.02, IRON, line, x, 0.42, 0);
    for (const [x, y, r] of [[2.3, 1.36, 0.13], [2.08, 1.5, 0.18], [1.76, 1.6, 0.23]]) mesh(new THREE.SphereGeometry(r, 28, 20), m("#ffffff", { top: "#ffffff", right: "#dfe3ec" }), line, x, y, 0).castShadow = false;
    // 樹、羊、揮手的小人
    for (const [x, z, s] of [[-7.6, -5.2, 1.7], [-7.7, 1.9, 1], [1.7, -5.9, 1.6], [7.7, 1.9, 0.95]]) K.pine(g, x, z, s, Y);
    const herd = folk(K, g); herd.sheep([-6.3, top, 5], -1.2, { size: 0.75 }); herd.person([1.6, top, 1.7], -1.2, { size: 0.76, coat: "#4a86c9", scarf: "#f2c14e", pose: "up" }); herd.build();
  },

  /** 抽籤分類頁：三種抽法擺在一起，道具就是各單元封面那幾件 */
  draw({ K, g }) {
    const put = (x, z, s) => { const o = new THREE.Group(); o.position.set(x, 0, z); o.scale.setScalar(s); g.add(o); return o; };
    COVERS.wheel({ K, g: put(-4.6, -0.6, 1.15) });
    const M = COVERS.gacha({ K, g: put(3.4, -1, 0.56) });
    dieAt(K, g, { top: 5, front: 1, x: -0.9, z: 4.4, s: 2.3, turn: -0.12 });
    return M;
  },
};

/** 大富翁的圖拼在首頁那一張裡，順序照 components/home/islands/models.js 的 ATLAS */
const ATLAS_SRC = atlas.src ?? atlas, ATLAS_AT = { start: 0, chance: 2, fate: 3, "01": 4, "02": 5, "01x": 20, 24: 21, "character/capybara": 22 };
const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("圖片載入失敗")); i.src = src; });
const stamp = (c, sheet, key, x, y, size) => { const i = ATLAS_AT[key], cell = 192; c.drawImage(sheet, (i % 5) * cell, Math.floor(i / 5) * cell, cell, cell, x, y, size, size); };

/** 扭蛋、散落的小東西用的固定亂數 */
function random(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

/** 彈珠台管子的玻璃（components/draw/ladder-tubes.js 那一種）：中間透、邊緣白，左上一道反光 */
function glass() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: "varying vec3 vN, vV; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }",
    fragmentShader: `varying vec3 vN, vV;
      void main(){
        vec3 n = normalize(vN); float rim = 1.0 - abs(dot(n, normalize(vV)));
        float edge = smoothstep(0.42, 0.8, rim), shine = smoothstep(0.9, 0.93, dot(n, normalize(vec3(-0.46, 0.42, 0.78))));
        gl_FragColor = vec4(mix(vec3(0.91, 0.97, 1.0), vec3(1.0), max(edge, shine)), max(0.24 + 0.56 * edge, shine * 0.85));
        #include <colorspace_fragment>
      }`,
  });
}
