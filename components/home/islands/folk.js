// 地景上的人與羊：圓鈍的一大塊身體、深色小頭、細細的腳，平塗不分明暗（參考圖的語彙，造型自己的）。
// 每個人、羊是一棵空的節點樹（stage 底下，座標是 land 的單位），同一種零件用一個 InstancedMesh 一次畫完。
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { made } from "@/lib/gl/made";
/* @animals */
import { animal, addBatches } from "./animals/rig";
import { moveAnimal } from "./animals/motion";
/* @end */
import { blob } from "./look";

const DARK = "#3f2e28", WOOL = "#fdefd2", BLACK = "#1f1714";
const paint = (geo, hex) => {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(hex), n = g.attributes.position.count, out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(out, i * 3);
  g.deleteAttribute("uv"); g.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return g;
};
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 12) => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)).scale(sx, sy, sz).translate(x, y, z);
const lathe = (points) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 28);
/** 圓頭的桿子：上端在原點、往下長 */
const limb = (r0, r1, h) => mergeGeometries([new THREE.CylinderGeometry(r0, r1, h, 8).translate(0, -h / 2, 0), new THREE.SphereGeometry(r0, 8, 6), new THREE.SphereGeometry(r1, 8, 6).translate(0, -h, 0)].map((g) => paint(g, "#fff")));

/** 零件：臉都朝 +x。white 的由每一個人自己的顏色決定 */
const PARTS = {
  wool: () => paint(mergeGeometries([blob(2.2, 5, 0.075).scale(1.32, 1.08, 1.06), blob(5, 3, 0.06).scale(0.34, 0.34, 0.34).translate(-1.3, 0.12, 0)].map((g) => paint(g, "#fff"))), WOOL),
  muzzle: () => mergeGeometries([
    paint(ball(0.4, 0.22, -0.16, 0, 1, 1.4, 0.92, 20).rotateZ(0.42), DARK), paint(ball(0.37, 0.02, 0.2, 0, 1, 0.9, 1.15, 20), DARK),
    ...[-1, 1].map((s) => paint(ball(0.2, -0.04, 0.36, s * 0.44, 1, 1, 1.15, 16), DARK)),
    ...[-1, 1].map((s) => paint(ball(0.06, 0.4, 0.12, s * 0.23), BLACK)),
  ]),
  duck: () => mergeGeometries([
    paint(blob(3, 3, 0.05).scale(0.78, 0.5, 0.56).translate(0, 0.3, 0), WOOL), paint(ball(0.3, -0.72, 0.52, 0, 1.2, 0.6, 0.7).rotateZ(-0.12), WOOL),
    paint(ball(0.36, 0.56, 1, 0, 1, 1, 0.95, 16), "#55783f"), paint(ball(0.16, 0.95, 0.94, 0, 1.4, 0.55, 1.1), "#fcb44e"),
    ...[-1, 1].map((s) => paint(ball(0.055, 0.8, 1.1, s * 0.2), BLACK)),
  ]),
  leg: () => paint(limb(0.13, 0.11, 1), DARK),
  hips: () => paint(lathe([[0, 0.66], [0.4, 0.68], [0.64, 0.86], [0.74, 1.1], [0, 1.2]]).scale(0.86, 1, 1), DARK),
  coat: () => paint(lathe([[0, 0.98], [0.72, 1], [0.84, 1.16], [0.86, 1.4], [0.78, 1.76], [0.62, 2.12], [0.4, 2.36], [0, 2.46]]).scale(0.86, 1, 1), "#fff"),
  scarf: () => paint(new THREE.TorusGeometry(0.33, 0.15, 8, 18).rotateX(Math.PI / 2).translate(0, 2.4, 0), "#fff"),
  head: () => paint(ball(0.5, 0, 2.84, 0, 0.96, 1.04, 1, 24), "#fff"),
  cap: () => paint(mergeGeometries([new THREE.SphereGeometry(0.54, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.46).rotateZ(0.28).translate(-0.02, 2.87, 0), ball(0.13, -0.16, 3.44, 0)].map((g) => paint(g, "#fff"))), "#fff"),
  face: () => mergeGeometries([
    paint(ball(0.13, 0.5, 2.78, 0), "#ee7a5c"),
    ...[-1, 1].map((s) => paint(ball(0.065, 0.45, 2.86, s * 0.21), BLACK)),
    paint(ball(0.07, 0.43, 2.6, 0, 0.7, 0.55, 1.5), BLACK),
  ]),
  arm: () => paint(limb(0.17, 0.15, 1.05), "#fff"),
  hand: () => paint(ball(0.15, 0, -1.17, 0), "#fff"),
};

const flatMat = (C) => C.mat("#ffffff", { top: "#ffffff", right: "#ffffff", tint: 1, vertex: true, noShade: true });

/** 舉手逃跑的小人，城堡被打中時用：一整個人併成一塊，臉朝 +z。傳進來的是城堡戰的零件 */
export function runaway(coats) {
  const dye = (geo, hex) => paint(geo, hex), arm = (s) => dye(limb(0.17, 0.15, 1.05), "#fff").rotateX(-s * 2.6).translate(0, 2.04, s * 0.56);
  const shapes = coats.map((coat) => mergeGeometries([
    PARTS.hips(), dye(PARTS.coat(), coat), dye(PARTS.scarf(), WOOL), dye(PARTS.head(), "#e2aa84"), dye(PARTS.cap(), "#4a3028"), PARTS.face(),
    ...[-1, 1].flatMap((s) => [dye(arm(s), coat), PARTS.leg().translate(0, 0.98, s * 0.26)]),
  ]).rotateY(-Math.PI / 2).scale(0.95, 0.95, 0.95));
  let mat;
  return (C, side) => { const g = new THREE.Group(); C.mesh(shapes[side < 0 ? 0 : 1], (mat ??= flatMat(C)), g); return g; };
}

export function folk(K, land) {
  const stage = new THREE.Group(), actors = [], nodes = Object.fromEntries(Object.keys(PARTS).map((k) => [k, []]));
  const joint = (parent, x = 0, y = 0, z = 0) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };
  const part = (parent, name, color = "#fff", x, y, z) => { const o = joint(parent, x, y, z); nodes[name].push({ o, color }); return o; };
  const actor = (at, scale, turn, rest) => {
    const root = joint(stage, ...at); root.scale.setScalar(scale); root.rotation.y = turn;
    const a = { root, body: joint(root), home: root.position.clone(), turn, phase: actors.length * 1.7, near: 0, legs: [], arms: [], ...rest };
    actors.push(a);
    return a;
  };
  return {
    /* @animals */
    /** @param {import("./animals/proportions").AnimalKind} kind @param {number[]} at @param {{size?: number, to?: THREE.Vector3}} options */
    animal(kind, at, turn = -2.2, options = {}) { return animal(this, actor, joint, kind, at, turn, options); },
    /* @end */
    /** @param {number[]} at [x, y, z] @param {number} turn 面向：0 是 +x（右），-π/2 是鏡頭 */
    sheep(at, turn = -2.2, /** @type {{ size?: number, to?: THREE.Vector3 }} */ { size = 1, to } = {}) {
      const a = actor(at, 1.18 * size, turn, { to, sheep: true });
      part(a.body, "wool", "#fff", 0, 1.62, 0);
      a.neck = joint(a.body, 1.12, 1.92, 0); part(a.neck, "muzzle");
      for (const x of [0.62, -0.62]) for (const z of [-0.42, 0.42]) a.legs.push(part(a.body, "leg", "#fff", x, 1.02, z));
      return a;
    },
    person(at, turn = -1.6, /** @type {{ size?: number, coat?: string, scarf?: string, skin?: string, cap?: string, pose?: "wait" | "up", to?: THREE.Vector3 }} */ { size = 1, coat = "#55b3ba", scarf = "#5a7e42", skin = "#6a5138", cap, pose = "wait", to } = {}) {
      const a = actor(at, 1.36 * size, turn, { to, pose });
      for (const z of [-0.26, 0.26]) a.legs.push(part(a.body, "leg", "#fff", 0, 0.98, z));
      a.top = joint(a.body); part(a.top, "hips"); part(a.top, "coat", coat); part(a.top, "scarf", scarf);
      a.neck = joint(a.top); part(a.neck, "head", skin); part(a.neck, "face"); if (cap) part(a.neck, "cap", cap);
      for (const s of [-1, 1]) { const arm = part(a.top, "arm", coat, 0, 2.04, s * 0.56); part(arm, "hand", skin); a.arms.push(arm); }
      return a;
    },
    duck(at, turn, size = 1) { const a = actor(at, 1.25 * size, turn, { duck: true }); part(a.body, "duck"); return a; },
    /** 全部擺好之後呼叫：做成多份網格，回傳 tick */
    build(/* @animals */{ manual = false, compact = false } = {}/* @end */) {
      const flat = flatMat(K.C), color = new THREE.Color(), root = new THREE.Group();
      const sets = Object.entries(nodes).filter(([, list]) => list.length).map(([name, list]) => {
        const geo = made("folk", [name], PARTS[name]), im = new THREE.InstancedMesh(geo, flat, list.length);
        im.castShadow = true; im.frustumCulled = false; root.add(im);
        list.forEach((n, i) => im.setColorAt(i, color.set(n.color)));
        return { im, list };
      });
      /* @animals */
      if (actors.some((a) => a.kind)) addBatches(actors, sets, root, flat, color, manual, compact);
      /* @end */
      land.add(root);
      let cheer = 0;
      const write = () => { stage.updateMatrixWorld(true); for (const { im, list } of sets) { list.forEach((n, i) => im.setMatrixAt(i, n.o.matrixWorld)); im.instanceMatrix.needsUpdate = true; } };
      /** loco：車頭在哪（land 的單位）。火車靠近時大家轉頭揮手，羊抬起頭來 */
      const tick = (t, dt, loco) => {
        cheer = Math.max(0, cheer - dt * 0.6);
        for (const a of actors) {
          const u = t + a.phase, close = Math.max(cheer, a.root.position.distanceTo(loco) < 19 ? 1 : 0);
          a.near += (close - a.near) * (1 - Math.exp(-dt * 5));
          const n = a.near;
          if (a.duck) { a.body.position.y = Math.sin(u * 1.8) * 0.05 + n * Math.abs(Math.sin(u * 6)) * 0.2; a.root.position.z = a.home.z + Math.sin(u * 0.25) * 1.6; a.body.rotation.x = Math.sin(u * 1.3) * 0.06; continue; }
          let step = 0;
          if (a.to) {
            // 在兩點之間來回散步，到頭停一下再轉身；火車來了就停下來看
            a.walked = (a.walked ?? 0) + dt * (1 - n);
            const gap = a.home.distanceTo(a.to), go = gap / (a.sheep ? 1.5 : 2.4), lap = go + 2.6, k = (a.walked + a.phase) % (lap * 2), back = k > lap, s = THREE.MathUtils.smoothstep(Math.min(1, (k % lap) / go), 0, 1);
            a.root.position.lerpVectors(a.home, a.to, back ? 1 - s : s);
            step = s > 0.01 && s < 0.99 ? 1 - n : 0;
            const want = Math.atan2(-(a.to.z - a.home.z), a.to.x - a.home.x) + (back ? Math.PI : 0), turn = Math.atan2(Math.sin(want - a.turn), Math.cos(want - a.turn));
            a.turn += turn * (1 - Math.exp(-dt * 4));
          }
          // 對著火車轉一點點，不整個人轉過去
          const aim = Math.atan2(-(loco.z - a.root.position.z), loco.x - a.root.position.x) - a.turn, look = THREE.MathUtils.clamp(Math.atan2(Math.sin(aim), Math.cos(aim)), -0.7, 0.7) * n;
          a.root.rotation.y = a.turn + look * 0.5;
          /* @animals */
          if (a.kind && !a.sheep) { moveAnimal(a, u, step, look, cheer); continue; }
          /* @end */
          const pace = Math.sin(u * (a.sheep ? 7 : 8));
          a.legs.forEach((leg, i) => { leg.rotation.z = (a.sheep ? [1, -1, -1, 1][i] * 0.42 : (i ? -1 : 1) * 0.5) * pace * step + (a.sheep ? [0.06, -0.1, 0.12, -0.04][i] : 0); });
          if (a.sheep) {
            // 低頭吃草一陣子、抬頭嚼幾下
            const graze = THREE.MathUtils.smoothstep(Math.sin(u * 0.45), -0.2, 0.25) * (1 - n) * (1 - step);
            a.neck.rotation.set(0, look * 0.5, -graze * 0.95 + Math.sin(u * 5) * 0.05 * graze); a.neck.position.y = 1.92 - graze * 0.55;
            a.body.position.y = Math.abs(pace) * 0.06 * step + Math.abs(Math.sin(u * 6)) * 0.35 * cheer;
            continue;
          }
          const wave = a.pose === "wait" ? n : 0, up = a.pose === "up" ? 1 : 0;
          a.body.position.y = Math.abs(pace) * 0.09 * step + Math.abs(Math.sin(u * 5)) * (0.12 * up + 0.16 * n + 0.2 * cheer);
          a.top.rotation.set(Math.sin(u * 1.3) * 0.025 + pace * 0.06 * step, 0, -0.03);
          a.neck.rotation.set(0, look * 0.5, 0);
          a.arms.forEach((arm, i) => {
            const s = i ? 1 : -1, swing = pace * 0.5 * step * s;
            // rotation.x 把手往外張：0 是垂下，接近 π 是舉高
            const lift = up ? 2.62 + Math.sin(u * 5 + i) * 0.12 : i ? 0.3 + wave * (2.25 + Math.sin(u * 9) * 0.32) : 0.3 + cheer * 2;
            arm.rotation.set(-s * lift, 0, swing);
          });
        }
        write();
      };
      tick(0, 1, new THREE.Vector3(1e4, 0, 0));
      // actors、sets、stage：匯出給自己的引擎用（scripts/launcher/export-home.mjs）
      return { root, tick, cheer() { cheer = 1; }, actors, sets, stage };
    },
  };
}
