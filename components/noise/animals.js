// 噪音計的八種動物。語彙照首頁的羊與鴨（components/home/islands/folk.js）：一大塊圓鈍的身體、細腿、小實心圓點眼睛、平塗，
// 靠耳朵、角、尾巴、花紋分辨。羊與鴨直接用首頁那一份，其他六種的零件在這裡，臉一樣朝 +x。
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { folk } from "@/components/home/islands/folk";
import { blob } from "@/components/home/islands/look";
import { made } from "@/lib/gl/made";
import { BEASTS, SPECIES } from "@/lib/noise/meadow";

const BLACK = "#1f1714", DARK = "#3f2e28", CREAM = "#fdefd2";
const ink = new THREE.Color();
/** 上色；dye 可以照每個三角形的中心回傳另一個顏色（乳牛的斑） */
const paint = (geo, hex, dye) => {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) {
    ink.set(dye?.((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3) || hex);
    for (let k = 0; k < 3; k++) ink.toArray(out, (i + k) * 3);
  }
  g.deleteAttribute("uv"); g.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return g;
};
const ball = (hex, r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 14) => paint(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)).scale(sx, sy, sz).translate(x, y, z), hex);
const lump = (hex, seed, [sx, sy, sz], [x, y, z]) => paint(blob(seed, 5, 0.04).scale(sx, sy, sz).translate(x, y, z), hex);
const both = (make) => [-1, 1].flatMap(make);
const UP = new THREE.Vector3(0, 1, 0);
/** 圓頭的桿子，從 a 到 b：脖子、角、尾巴 */
const rod = (hex, a, b, r0, r1 = r0) => {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), dir = to.clone().sub(from), long = dir.length();
  const g = mergeGeometries([new THREE.CylinderGeometry(r1, r0, long, 12).translate(0, long / 2, 0), new THREE.SphereGeometry(r0, 12, 8), new THREE.SphereGeometry(r1, 12, 8).translate(0, long, 0)]);
  return paint(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize())).translate(...a), hex);
};
/** 尖的：耳朵、角、狐狸的嘴。朝上，再照 rx、rz 傾斜 */
const cone = (hex, r, h, [x, y, z], rx = 0, rz = 0, flat = 1) => paint(new THREE.ConeGeometry(r, h, 12).scale(1, 1, flat).translate(0, h / 2, 0).rotateX(rx).rotateZ(rz).translate(x, y, z), hex);
/** 扁扁的耳朵：長橢圓，底部在 (x, y, z) */
const ear = (hex, r, h, [x, y, z], rx, rz, thin = 0.5) => paint(new THREE.SphereGeometry(1, 14, 10).scale(r * thin, h / 2, r).translate(0, h / 2, 0).rotateX(rx).rotateZ(rz).translate(x, y, z), hex);

const COW_SPOTS = [[-1, 3, 0.7, 0.86], [0.75, 2.9, -0.75, 0.8], [0.35, 2.05, 1.1, 0.72], [-1.45, 1.9, -0.75, 0.7], [1.3, 1.75, 0.8, 0.45], [-0.6, 2, -1.1, 0.4]];

/** 乳牛的身體：先把斑塊邊界附近的頂點推到邊界上再上色，斑塊的邊才是圓的、不是鋸齒 */
function cowHide() {
  const geo = blob(11, 14, 0.04).scale(1.78, 1.16, 1.12).translate(0, 2.16, 0), p = geo.attributes.position, near = 0.085;
  for (let i = 0; i < p.count; i++) for (const [a, b, c, r] of COW_SPOTS) {
    const x = p.getX(i) - a, y = p.getY(i) - b, z = p.getZ(i) - c, d = Math.hypot(x, y, z);
    if (Math.abs(d - r) < near) { p.setXYZ(i, a + (x * r) / d, b + (y * r) / d, c + (z * r) / d); break; }
  }
  return paint(geo, CREAM, (x, y, z) => COW_SPOTS.some(([a, b, c, r]) => Math.hypot(x - a, y - b, z - c) < r) && DARK);
}

/** 每一種：身體、頭、脖子的樞軸、低頭時轉多少與下降多少、腿的粗細與顏色 */
const SHAPES = {
  rabbit: {
    body: () => [
      lump("#b78a63", 4, [1.02, 0.86, 0.84], [-0.05, 1.02, 0]), ball(CREAM, 0.44, 0.6, 0.86, 0, 0.9, 1, 1),
      ...both((s) => [ball("#a67852", 0.52, -0.5, 0.74, s * 0.46, 1.1, 1, 0.7)]), ball(CREAM, 0.31, -1.08, 1.02, 0),
    ],
    head: () => [
      ball("#b78a63", 0.58, 0.2, 0.24, 0, 1.08, 0.95, 0.92, 18), ball(CREAM, 0.27, 0.62, 0.08, 0, 0.9, 0.85, 1.2), ball(BLACK, 0.075, 0.86, 0.18, 0, 0.8, 0.8, 1.2),
      ...both((s) => [ear("#7d5840", 0.25, 1.62, [0.02, 0.62, s * 0.24], s * 0.16, 0.3, 0.45), ear("#e3bd9c", 0.15, 1.2, [0.1, 0.74, s * 0.25], s * 0.16, 0.3, 0.45), ball(BLACK, 0.07, 0.62, 0.36, s * 0.32)]),
    ],
    neck: [0.6, 1.5], dip: [0.75, 0.5], legs: { r: [1, 1.5], z: [0.28, 0.44], color: "#7d5840" },
  },
  pig: {
    body: () => [lump("#f2aaa0", 7, [1.5, 1.08, 1.08], [0, 1.6, 0]), paint(new THREE.TorusGeometry(0.2, 0.075, 8, 18, 5.4).rotateY(0.5).translate(-1.66, 1.95, 0), "#c96a63")],
    head: () => [
      ball("#ea958b", 0.76, 0.12, 0.05, 0, 0.96, 1, 1, 20),
      paint(new THREE.CylinderGeometry(0.36, 0.4, 0.46, 18).rotateZ(-Math.PI / 2).translate(0.86, -0.1, 0), "#c96a63"),
      ...both((s) => [ball(DARK, 0.085, 1.09, -0.06, s * 0.15, 0.5, 1.2, 0.9), ear("#c96a63", 0.3, 0.66, [0.02, 0.58, s * 0.42], s * 0.5, -0.5, 0.4), ball(BLACK, 0.075, 0.68, 0.28, s * 0.36)]),
    ],
    neck: [1.2, 1.7], dip: [0.7, 0.5], legs: { r: [1.55, 1.55], z: [0.5, 0.5], color: "#a4524c" },
  },
  fox: {
    body: () => [
      lump("#e07a38", 9, [1.28, 0.76, 0.7], [0, 1.58, 0]), ball(CREAM, 0.52, 0.86, 1.42, 0, 0.85, 1.1, 0.95, 16),
      // 大尾巴：往後翹，白尾尖
      paint(new THREE.SphereGeometry(0.52, 18, 12).scale(1.8, 1, 1).rotateZ(-0.6).translate(-1.8, 2.04, 0), "#e07a38"), paint(new THREE.SphereGeometry(0.39, 16, 12).scale(1.3, 1, 1).rotateZ(-0.6).translate(-2.4, 2.46, 0), CREAM),
    ],
    head: () => [
      ball("#e07a38", 0.6, 0.12, 0.24, 0, 1, 0.92, 1.08, 20), cone(CREAM, 0.46, 0.92, [0.42, 0.06, 0], 0, -Math.PI / 2 - 0.06), ball(CREAM, 0.5, 0.36, 0, 0, 0.86, 0.74, 1.04, 18), ball(BLACK, 0.12, 1.32, 0.01, 0),
      ...both((s) => [cone(DARK, 0.3, 0.78, [0.02, 0.6, s * 0.36], s * 0.2, 0.1, 0.8), ball(BLACK, 0.075, 0.6, 0.42, s * 0.3)]),
    ],
    neck: [1, 2.02], dip: [0.7, 0.45], legs: { r: [1, 1], z: [0.32, 0.32], color: DARK },
  },
  cow: {
    body: () => [
      cowHide(),
      ball("#e9a699", 0.36, -0.72, 1.12, 0, 1.2, 0.8, 1), rod(DARK, [-1.72, 2.7, 0], [-2.08, 1.55, 0], 0.08, 0.07), ball(DARK, 0.18, -2.1, 1.42, 0, 0.9, 1.5, 0.9),
    ],
    head: () => [
      ball(DARK, 0.66, 0.3, 0.05, 0, 1.06, 1, 0.92, 20), ball("#e9a699", 0.44, 0.9, -0.24, 0, 0.9, 0.82, 1.12, 18), ball(CREAM, 0.3, 0.72, 0.34, 0, 0.7, 1.25, 0.5),
      ...both((s) => [
        ball(DARK, 0.065, 1.27, -0.18, s * 0.19), cone("#e6c893", 0.15, 0.62, [0.1, 0.52, s * 0.34], s * 0.62, 0.05), ear(DARK, 0.22, 0.72, [0.06, 0.34, s * 0.5], s * 1.45, 0),
      ]),
    ],
    neck: [1.52, 2.66], dip: [0.85, 0.85], legs: { r: [1.4, 1.4], z: [0.6, 0.6], color: DARK },
  },
  deer: {
    body: () => [
      lump("#b8743f", 13, [1.3, 0.78, 0.7], [0, 2.32, 0]), ball(CREAM, 0.36, -1.14, 2.42, 0, 0.8, 1, 1),
      ...both((s) => [[-0.75, 2.78, 0.34], [-0.25, 2.94, 0.33], [0.3, 2.88, 0.38], [-0.5, 2.5, 0.61], [0.05, 2.6, 0.64]].map(([x, y, z]) => ball(CREAM, 0.12, x, y, s * z, 1, 1, 1, 8))),
    ],
    head: () => [
      rod("#b8743f", [-0.1, -0.1, 0], [0.55, 1.3, 0], 0.42, 0.3), ball("#b8743f", 0.44, 0.76, 1.45, 0, 1.2, 0.9, 0.88, 18), ball(CREAM, 0.26, 1.2, 1.3, 0, 1.1, 0.85, 0.95), ball(BLACK, 0.12, 1.45, 1.36, 0),
      ...both((s) => [
        ear("#8a552e", 0.2, 0.68, [0.5, 1.66, s * 0.3], s * 1.15, 0.1), ball(BLACK, 0.075, 1.02, 1.6, s * 0.29),
        rod("#6a4530", [0.55, 1.78, s * 0.17], [0.2, 2.5, s * 0.6], 0.1, 0.085), rod("#6a4530", [0.2, 2.5, s * 0.6], [0.28, 3.25, s * 0.78], 0.085, 0.06),
        rod("#6a4530", [0.36, 2.18, s * 0.4], [0.86, 2.7, s * 0.52], 0.075, 0.055), rod("#6a4530", [0.21, 2.62, s * 0.62], [-0.3, 3.05, s * 0.7], 0.075, 0.055),
      ]),
    ],
    neck: [0.95, 2.6], dip: [1.5, 0.4], legs: { r: [0.95, 0.95], z: [0.34, 0.34], color: "#7a4a2c" },
  },
  bear: {
    body: () => [lump("#6f4c39", 17, [1.62, 1.2, 1.2], [-0.05, 1.9, 0]), ball("#6f4c39", 0.98, 0.62, 2.18, 0, 1, 0.95, 1, 20), ball("#553829", 0.24, -1.62, 2.2, 0)],
    head: () => [
      ball("#835c46", 0.86, 0.3, 0.05, 0, 0.98, 0.94, 1, 22), ball("#d2a67c", 0.45, 0.98, -0.16, 0, 1.05, 0.82, 1, 18), ball(BLACK, 0.17, 1.4, 0.02, 0, 0.8, 0.75, 1.25),
      ...both((s) => [ball("#553829", 0.32, 0.08, 0.74, s * 0.56, 0.8, 1, 1), ball("#d2a67c", 0.17, 0.27, 0.76, s * 0.57, 0.7, 1, 1), ball(BLACK, 0.085, 0.94, 0.3, s * 0.34)]),
    ],
    neck: [1.36, 2.3], dip: [0.6, 0.6], legs: { r: [2.6, 2.6], z: [0.66, 0.66], color: "#553829" },
  },
};
/** 羊與鴨：樞軸與低頭的樣子照 folk.js */
const SHEEP = { neck: [1.12, 1.92], dip: [0.95, 0.55] };
/** 第二隻的毛色，跟原本的顏色相乘 */
const DARKER = { sheep: "#6d5a55", rabbit: "#a9adb8" };

/** 把 BEASTS 每一隻都做好，回傳照 Pose 擺姿勢的 draw。同一種零件用一個 InstancedMesh 畫完 */
export function createAnimals(K, root, beasts = BEASTS) {
  const flat = K.C.mat("#ffffff", { top: "#ffffff", right: "#ffffff", tint: 1, vertex: true, noShade: true });
  const F = folk(K, root), stage = new THREE.Group(), color = new THREE.Color(), joint = (parent, x = 0, y = 0, z = 0) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };
  const legs = [], kinds = new Map();
  const actors = beasts.map(({ kind, size, coat }) => {
    if (kind === "duck") return F.duck([0, 0, 0], 0, size);
    if (kind === "sheep") return Object.assign(F.sheep([0, 0, 0], 0, { size }), { rest: SHEEP, coat });
    const { neck, legs: leg } = SHAPES[kind], { hip, legX, scale } = SPECIES[kind];
    const o = joint(stage), body = joint(o), head = joint(body, ...neck);
    o.scale.setScalar(scale * size);
    const limbs = [1, 1, -1, -1].map((fore, i) => { const l = joint(body, fore * legX, hip, (i % 2 ? 1 : -1) * leg.z[fore > 0 ? 0 : 1]); l.scale.x = l.scale.z = leg.r[fore > 0 ? 0 : 1]; legs.push({ o: l, color: leg.color }); return l; });
    kinds.set(kind, [...(kinds.get(kind) ?? []), { body, head, coat }]);
    return { root: o, body, neck: head, legs: limbs, rest: SHAPES[kind], kind };
  });
  const herd = F.build(), sets = [];
  const many = (geo, list) => {
    const im = new THREE.InstancedMesh(geo, flat, list.length);
    im.castShadow = true; im.frustumCulled = false; root.add(im);
    list.forEach((n, i) => im.setColorAt(i, color.set(n.color)));
    sets.push({ im, list });
  };
  for (const [kind, list] of kinds) for (const part of /** @type {const} */ (["body", "head"]))
    many(made("beast", [kind, part], () => mergeGeometries(SHAPES[kind][part]().flat())), list.map((n) => ({ o: n[part], color: n.coat ? DARKER[kind] : "#ffffff" })));
  if (legs.length) many(made("beast leg", [], () => rod("#ffffff", [0, 0, 0], [0, -1, 0], 0.13, 0.115)), legs);
  const wool = actors.filter((a) => a.sheep);
  wool.forEach((a, i) => a.coat && herd.sets[0].im.setColorAt(i, color.set(DARKER.sheep)));

  return {
    /** poses 是 meadow.ts 算好的姿勢；t 是秒，still 是減少動態 */
    draw(poses, t, still) {
      poses.forEach((p, i) => {
        const a = actors[i];
        a.root.position.set(p.x, p.visible ? p.y : -400, p.z);
        if (!p.visible) return;
        a.root.rotation.set(0, p.turn, p.slope);
        a.body.position.y = p.lift;
        a.body.rotation.set(a.duck && !still ? Math.sin(t * 1.3 + i) * 0.06 : p.roll, 0, p.pitch);
        if (a.duck) return;
        const { neck: [x, y], dip: [angle, drop] } = a.rest;
        a.legs.forEach((leg, n) => { leg.rotation.z = p.legs[n].angle; leg.scale.y = p.legs[n].length; });
        a.neck.rotation.set(0, p.look, -p.graze * angle + p.up * 0.14 + (still ? 0 : Math.sin(t * 5 + i) * 0.05 * p.graze));
        a.neck.position.set(x, y - p.graze * drop + p.up * 0.2, 0);
      });
      stage.updateMatrixWorld(true); herd.stage.updateMatrixWorld(true);
      for (const { im, list } of [...sets, ...herd.sets]) { list.forEach((n, i) => im.setMatrixAt(i, n.o.matrixWorld)); im.instanceMatrix.needsUpdate = true; }
    },
  };
}
