// 所有特效沿相機的右、上方向定位，原點跟著實際被打中的怪物、護盾或核心。
// 幾何只建一次，重複出招只改位置、比例和可見範圍。
import * as THREE from "three";
import { clamp, mix, smooth } from "@/components/home/islands/models";
import { joint } from "./guardians";

const WINDUP = { light: 265, ice: 440, heavy: 620, thunder: 520 };
const TINT = { light: "#51e3ef", ice: "#72bcff", heavy: "#ffad27", thunder: "#ffd531" };
export const contactTime = (s, boss) => s.feedback.correct
  ? WINDUP[s.weapon]
  : (boss ? 595 : 325);

function effect(parent, geometry, color, layer) {
  const o = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
  }));
  o.renderOrder = layer;
  parent.add(o);
  return o;
}

// 兩頭漸尖的弧線。用 drawRange 掃過，刀尖和殘影錯開。
function blade(parent, color, layer, width, bend) {
  const xyz = [], indices = [];
  for (let i = 0; i <= 40; i++) {
    const x = i / 20 - 1, w = (1 - x * x) * width;
    const y = x * x * bend;
    xyz.push(x, y + w, 0, x, y - w, 0);
    const a = i * 2;
    if (i) indices.push(a - 2, a - 1, a, a - 1, a + 1, a);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(xyz, 3));
  geo.setIndex(indices);
  return effect(parent, geo, color, layer);
}

// 一長兩短三枚冰晶從下方匯聚，槍尖先刺中，側翼和碎冰稍晚才散開。
function iceLances(root) {
  const group = joint(root);
  const point = new THREE.OctahedronGeometry(1);
  const spears = [-1, 0, 1].map((i) => {
    const spear = joint(group);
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
    return spear;
  });
  return (active, ms) => {
    group.visible = active && ms < 155;
    if (!group.visible) return;
    spears.forEach((spear, i) => {
      const wing = i - 1;
      const age = ms - Math.abs(wing) * 50;
      const fly = smooth((age + 260) / 260);
      const scale = smooth((age + 440) / 160) * (1 - smooth(age / 105));
      spear.scale.setScalar(scale * (wing ? 0.67 : 1));
      spear.position.set(wing * (0.65 - fly * 0.54), -0.51 + fly * 0.56, 0);
    });
  };
}

// 閃電沿折線一次落下，細支線跟主幹同時回閃。
function lightning(root) {
  const group = joint(root);
  const paths = [
    [[0.24, 2.2], [-0.14, 1.28], [0.06, 1.34], [-0.18, 0.71], [0.14, 0.82], [-0.08, 0.29], [0.05, 0.34], [0, 0]],
    [[-0.18, 0.71], [-0.55, 0.59], [-0.49, 0.47], [-0.88, 0.17]],
    [[0.06, 1.34], [0.46, 0.99], [0.31, 0.92], [0.62, 0.56]],
  ];
  const bolts = paths.flatMap((path, i) => [0.08, 0.034].map((width, j) => {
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
    return effect(group, geo, j ? "#ffffea" : "#ffae16", 5 + j);
  }));
  const sigil = effect(group, new THREE.RingGeometry(0.88, 1, 8), "#ffc32f", 4);
  sigil.rotation.x = 1.14;
  return (active, ms) => {
    group.visible = active && ms < 240;
    if (!group.visible) return;
    const charge = smooth((ms + 520) / 380);
    sigil.scale.setScalar(0.66 * charge);
    sigil.position.y = 0.91 - charge * 0.17;
    sigil.material.opacity = 1 - smooth((ms + 45) / 120);
    const remaining = 1 - smooth((ms + 128) / 128);
    for (const o of bolts) {
      o.position.y = remaining * 1.7;
      o.scale.x = ms > 78 ? -0.81 : 1;
      o.material.opacity = (1 - smooth((ms - 115) / 120)) * (ms > 42 && ms < 78 ? 0.14 : 1);
    }
  };
}

export function combat(scene, cam, glow) {
  const root = joint(scene), slash = joint(root), stone = joint(root), burst = joint(root);
  root.visible = false;
  const ice = iceLances(root), thunder = lightning(root);
  const cuts = [
    blade(slash, "#168cb8", 4, 0.104, 0.32),
    blade(slash, "#60f7f1", 5, 0.079, 0.32),
    blade(slash, "#faffff", 6, 0.037, 0.32),
    blade(slash, "#abffff", 5, 0.015, 0.21),
  ];
  cuts[2].position.y = -0.031;
  cuts[3].position.y = 0.18;
  const facet = new THREE.IcosahedronGeometry(1);
  const ember = effect(stone, facet, "#f56023", 4);
  const flame = effect(stone, facet, "#ffb824", 5);
  flame.scale.setScalar(0.82);
  const core = effect(stone, facet, "#fff6bc", 6);
  core.scale.setScalar(0.51);
  core.position.y = -0.25;
  const halo = glow("#ff8738", 4.25, 0.76);
  halo.material.depthTest = false;
  halo.renderOrder = 2;
  stone.add(halo);
  const tail = joint(stone);
  const cone = new THREE.ConeGeometry(1, 1, 6);
  for (const [x, size, length, color] of [[0, 0.88, 3.7, "#f66321"], [0.22, 0.54, 2.9, "#ffbd28"], [-0.72, 0.21, 2.32, "#ff993b"], [1.09, 0.11, 1.7, "#ffb327"]]) {
    const o = effect(tail, cone, color, color === "#ffbd28" ? 4 : 3);
    o.position.set(x, length / 2 + 0.26, 0);
    o.scale.set(size, length, size);
  }
  const wave = effect(burst, new THREE.RingGeometry(0.93, 1, 48), "#ffffff", 7);
  const flash = glow("#fffce0", 1.65);
  flash.material.depthTest = false;
  flash.renderOrder = 8;
  burst.add(flash);
  const shard = new THREE.OctahedronGeometry(1);
  const rays = Array.from({ length: 14 }, (_, i) => {
    const a = i * Math.PI * 2 / 14 + 0.14 * Math.sin(8 * i);
    const o = effect(burst, shard, "#ffffff", 9);
    o.rotation.z = a - Math.PI / 2;
    return { o, x: Math.cos(a), y: Math.sin(a), length: 0.65 + 0.35 * Math.sin(i * 7) };
  });

  function tick(shot, now, point) {
    root.visible = !!shot;
    if (!shot) return;
    const { heavy, foe, contact, correct, side } = shot;
    const ms = now - contact;
    root.position.copy(point);
    root.quaternion.copy(cam.quaternion);
    root.scale.setScalar(cam.position.distanceTo(point) * (foe.boss ? 0.26 : 0.34));
    const weapon = correct && shot.s.weapon;
    ice(weapon === "ice", ms);
    thunder(weapon === "thunder", ms);
    slash.visible = weapon === "light" && ms < 230;
    stone.visible = weapon === "heavy" && ms < 0;
    burst.visible = ms >= 0;
    if (slash.visible) {
      slash.rotation.z = side * 0.63;
      slash.scale.x = -side;
      cuts.forEach((o, i) => {
        const t = ms - (i === 3 ? 55 : 0);
        const start = Math.floor(40 * smooth((t - 18) / 135));
        const end = Math.floor(40 * smooth((t + 122) / 216));
        o.geometry.setDrawRange(6 * start, 6 * Math.max(0, end - start));
        o.material.opacity = (i === 0 ? 0.69 : 1) * (1 - smooth((t - 20) / 145));
      });
    }
    if (stone.visible) {
      const charge = smooth((ms + 620) / 230), t = clamp((ms + 390) / 390);
      const distance = 1 - (0.24 * t + 0.76 * t * t * t);
      stone.position.set(0.92 * distance, 0.91 * distance + 0.09 * charge * (1 - t), 0);
      stone.rotation.z = -0.78;
      stone.scale.setScalar(charge * (0.22 + 0.086 * t + 0.012 * Math.sin(ms * 0.04)));
      tail.scale.y = smooth(t * 1.5);
      ember.rotation.z = ms * 0.009;
      flame.rotation.y = ms * 0.017;
    }
    if (!burst.visible) return;
    const t = clamp(ms / (heavy ? 410 : 300)), radius = 1 - (1 - t) ** 3;
    const tint = correct ? TINT[weapon] : "#ff724a";
    wave.material.color.set(tint);
    wave.material.opacity = (1 - t) ** 2;
    wave.scale.setScalar((heavy ? 1.18 : 0.83) * radius + 0.09);
    flash.material.opacity = 1 - smooth(ms / (heavy ? 165 : 110));
    for (const [i, ray] of rays.entries()) {
      const { o, x, y, length } = ray;
      const reach = (0.18 + radius * (heavy ? 1.25 : 0.95)) * length;
      o.position.set(x * reach, y * reach - 0.25 * t * t, 0);
      o.scale.set(weapon === "ice" ? 0.095 : 0.035, mix(0.1, 0.38, length), 0.02).multiplyScalar((1 - t) * (heavy ? 1.3 : 1));
      o.material.color.set(i % 3 ? tint : "#ffffff");
      o.material.opacity = 1 - t;
    }
  }
  return tick;
}
