// 所有特效沿相機的右、上方向定位，原點跟著實際被打中的怪物、護盾或核心。
// 幾何只建一次，重複出招只改位置、比例和可見範圍；怎麼動在 poses.ts 的 strikePose，跟自己的引擎共用。
import * as THREE from "three";
import { joint } from "./guardians";
import { bladeShape, BLADES, jointsOf, strikePose } from "./poses";

function effect(parent, geometry, color, layer, name = "") {
  const o = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
  }));
  o.renderOrder = layer;
  o.name = name;
  parent.add(o);
  return o;
}

function blade(parent, color, layer, i) {
  const { pos, index } = bladeShape(...BLADES[i]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  return effect(parent, geo, color, layer, `cut${i}`);
}

function iceLances(root) {
  const group = joint(root, 0, 0, 0, "ice");
  const point = new THREE.OctahedronGeometry(1);
  for (const i of [-1, 0, 1]) {
    const spear = joint(group, 0, 0, 0, `spear${i + 1}`);
    for (const [width, length, x, color, layer] of [
      [0.13, 0.57, 0, "#327bc2", 4],
      [0.094, 0.53, -0.015, "#79daff", 5],
      [0.037, 0.49, -0.044, "#ebffff", 6],
    ]) {
      const o = effect(spear, point, color, layer);
      o.scale.set(width, length, width);
      o.position.set(x, -length, 0);
    }
    spear.rotation.z = i * 0.46;
  }
}

function lightning(root) {
  const group = joint(root, 0, 0, 0, "thunder");
  const paths = [
    [[0.24, 2.2], [-0.14, 1.28], [0.06, 1.34], [-0.18, 0.71], [0.14, 0.82], [-0.08, 0.29], [0.05, 0.34], [0, 0]],
    [[-0.18, 0.71], [-0.55, 0.59], [-0.49, 0.47], [-0.88, 0.17]],
    [[0.06, 1.34], [0.46, 0.99], [0.31, 0.92], [0.62, 0.56]],
  ];
  paths.forEach((path, i) => [0.08, 0.034].forEach((width, j) => {
    const xyz = [], indices = [];
    path.forEach(([x, y], k) => {
      const w = (i ? 0.42 : 1) * width * (1 - 0.84 * k / (path.length - 1));
      xyz.push(x - w, y, 0, x + w, y, 0);
      const a = k * 2;
      if (k) indices.push(a - 2, a - 1, a, a, a - 1, a + 1);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(xyz, 3));
    geo.setIndex(indices);
    effect(group, geo, j ? "#ffffea" : "#ffae16", 5 + j, `bolt${i * 2 + j}`);
  }));
  const sigil = effect(group, new THREE.RingGeometry(0.88, 1, 8), "#ffc32f", 4, "sigil");
  sigil.rotation.x = 1.14;
}

const brush = {
  fade(o, opacity) { o.material.opacity = opacity; },
  tint(o, color) { o.material.color.set(color); },
  sweep(o, start, count) { o.geometry.setDrawRange(6 * start, 6 * count); },
};

export function combat(scene, cam, glow) {
  const root = joint(scene), slash = joint(root, 0, 0, 0, "slash"), stone = joint(root, 0, 0, 0, "stone"), burst = joint(root, 0, 0, 0, "burst");
  root.visible = false;
  iceLances(root);
  lightning(root);
  const cuts = [
    blade(slash, "#168cb8", 4, 0),
    blade(slash, "#60f7f1", 5, 1),
    blade(slash, "#faffff", 6, 2),
    blade(slash, "#abffff", 5, 3),
  ];
  cuts[2].position.y = -0.031;
  cuts[3].position.y = 0.18;
  const facet = new THREE.IcosahedronGeometry(1);
  effect(stone, facet, "#f56023", 4, "ember");
  const flame = effect(stone, facet, "#ffb824", 5, "flame");
  flame.scale.setScalar(0.82);
  const core = effect(stone, facet, "#fff6bc", 6);
  core.scale.setScalar(0.51);
  core.position.y = -0.25;
  const halo = glow("#ff8738", 4.25, 0.76);
  halo.material.depthTest = false;
  halo.renderOrder = 2;
  halo.name = "halo";
  stone.add(halo);
  const tail = joint(stone, 0, 0, 0, "tail");
  const cone = new THREE.ConeGeometry(1, 1, 6);
  for (const [x, size, length, color] of [[0, 0.88, 3.7, "#f66321"], [0.22, 0.54, 2.9, "#ffbd28"], [-0.72, 0.21, 2.32, "#ff993b"], [1.09, 0.11, 1.7, "#ffb327"]]) {
    const o = effect(tail, cone, color, color === "#ffbd28" ? 4 : 3);
    o.position.set(x, length / 2 + 0.26, 0);
    o.scale.set(size, length, size);
  }
  effect(burst, new THREE.RingGeometry(0.93, 1, 48), "#ffffff", 7, "wave");
  const flash = glow("#fffce0", 1.65);
  flash.material.depthTest = false;
  flash.renderOrder = 8;
  flash.name = "flash";
  burst.add(flash);
  const shard = new THREE.OctahedronGeometry(1);
  for (let i = 0; i < 14; i++) effect(burst, shard, "#ffffff", 9, `ray${i}`);
  const pose = strikePose(jointsOf(root), brush);

  /** 出招的這一刻擺到 point 上，正對鏡頭；shot 是空的就收起來 */
  function tick(shot, now, point) {
    root.visible = !!shot;
    if (!shot) return;
    const { heavy, foe, contact, correct, side } = shot;
    root.position.copy(point);
    root.quaternion.copy(cam.quaternion);
    root.scale.setScalar(cam.position.distanceTo(point) * (foe.boss ? 0.26 : 0.34));
    pose({ weapon: correct && shot.s.weapon, ms: now - contact, heavy, side });
  }
  return { tick, root };
}
