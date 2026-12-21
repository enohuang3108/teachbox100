// 一個模型同時是佈景和對手。wake 從 0 到 1 展開關節，收起時露出原本的木料、樹、水輪或石頭。
import * as THREE from "three";
import { blob } from "@/components/home/islands/look";
import { mix } from "@/components/home/islands/models";

const BARK = "#975634", TIMBER = "#b8713d", TEAL = "#42b5b2", MOSS = "#b4c94c";
const ROCK = "#bda48e", SAND = "#dab997", GOLD = "#ffb626", DARK = "#422e24";
const sides = [-1, 1];

export function joint(parent, x = 0, y = 0, z = 0) {
  const o = new THREE.Group();
  parent.add(o);
  o.position.set(x, y, z);
  return o;
}

// 低多邊形樹冠與山石。保留首頁的塊面，在同色面之間多留一點細微的角度差。
export function facet(K, parent, color, x, y, z, w, h, d, seed = 1) {
  const geo = blob(seed, 1, 0.085);
  const normals = geo.attributes.normal;
  const shade = [];
  for (let i = 0; i < normals.count; i++) {
    const k = 0.96 + 0.055 * normals.getY(i) - 0.045 * normals.getX(i);
    shade.push(k, k, 1);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(shade, 3));
  const tone = (l) => new THREE.Color(color).offsetHSL(0, 0, l).getStyle();
  const part = K.mesh(geo, K.m(color, { top: tone(0.045), right: tone(-0.035), vertex: true }), parent, x, y, z);
  part.scale.set(w, h, d);
  return part;
}

function leaf(K, g, x, y, z, s = 1) {
  const stem = joint(g, x, y, z);
  stem.scale.setScalar(s);
  K.cyl(0.025, 0.042, 0.38, BARK, stem, 0.06, 0.16, 0, 6).rotation.z = -0.38;
  facet(K, stem, "#f48127", 0.22, 0.35, 0, 0.17, 0.08, 0.075).rotation.z = 0.44;
  facet(K, stem, GOLD, 0, 0.32, 0, 0.14, 0.07, 0.08).rotation.z = -0.85;
}

// 共用霧面眼窩，琥珀色瞳片依角色切成不同形狀。面朝 +z。
function mask(K, parent, x, y, z, width, kind) {
  const g = joint(parent, x, y, z);
  g.scale.setScalar(width);
  const inset = K.m(DARK, { right: "#39271e", noShade: true });
  if (kind === "wheel") {
    const hub = K.cyl(0.5, 0.5, 0.075, DARK, g, 0, 0, -0.038, 32);
    hub.rotation.x = Math.PI / 2;
    hub.material = inset;
  } else {
    K.rbox(1, 0.355, 0.3, 0.14, DARK, g, 0, 0, -0.15).material = inset;
  }
  const amber = K.m("#ffc355", { top: "#ffd470", right: "#ffba39", noShade: true });
  const open = joint(g);
  for (const s of sides) {
    let eye;
    if (kind === "wheel") {
      // 切成菱形的瞳片固定在軸心，不隨外輪翻轉。
      eye = K.rbox(0.146, 0.146, 0.029, 0.012, GOLD, open, 0, 0, 0);
      eye.material = amber;
      eye.rotation.z = Math.PI / 4;
    } else if (kind === "giant" || kind === "gate") {
      const outline = new THREE.Shape();
      const points = kind === "gate"
        ? [[-0.12, -0.04], [-0.08, -0.084], [0.08, -0.047], [0.114, 0.104]]
        : [[-0.14, 0.062], [-0.023, -0.091], [0.075, -0.091], [0.142, 0.02], [0.115, 0.095], [-0.08, 0.095]];
      points.forEach(([a, b], i) => { if (i) outline.lineTo(a * s, b); else outline.moveTo(a * s, b); });
      outline.closePath();
      eye = K.mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.013, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }), amber, open);
    } else {
      const [w, h] = kind === "crab" ? [0.113, 0.113] : kind === "pebble" ? [0.146, 0.106] : [0.204, 0.05];
      eye = K.rbox(w, h, 0.05, 0.024, GOLD, open, 0, 0, 0);
      eye.material = amber;
      if (kind === "crab") eye.position.y = s * 0.031;
    }
    eye.position.x = s * 0.197;
    eye.castShadow = false;
  }
  return { g, open };
}

// 在車站旁低頭吃草。跳上橋時蓬開頸毛，反擊時低頭衝撞。
function sheep(K, root) {
  const wool = "#fff1d4", dark = "#48312b";
  const ram = joint(root), body = joint(ram, 0, 1.15, 0);
  facet(K, body, wool, 0, 0, -0.1, 1.05, 0.9, 1.14, 3);
  facet(K, body, wool, 0, 0.12, -1.18, 0.24, 0.25, 0.26);
  const neck = joint(body, 0, 0.23, 0.68);
  const mane = joint(neck);
  for (let i = 0; i < 9; i++) {
    const a = i * Math.PI * 2 / 9;
    facet(K, mane, wool, Math.sin(a) * 0.82, Math.cos(a) * 0.64, -0.1, 0.43, 0.41, 0.49, i + 1);
  }
  const face = joint(neck, 0, 0, 0.32);
  K.rbox(1.16, 1.09, 0.84, 0.38, dark, face, 0, 0, 0);
  const features = joint(face);
  const amber = K.m("#ffd065", { right: "#ffbe36", noShade: true });
  for (const s of sides) {
    const ear = joint(features, s * 0.52, 0.15, 0.15);
    ear.rotation.z = -s * 0.37;
    facet(K, ear, dark, s * 0.15, 0, 0, 0.225, 0.115, 0.1, 4);
    facet(K, ear, "#d68c70", s * 0.175, -0.01, 0.078, 0.132, 0.055, 0.042, 4);
    const eye = K.cyl(0.072, 0.072, 0.09, GOLD, features, s * 0.25, -0.085, 0.387, 32);
    eye.rotation.x = Math.PI / 2;
    eye.material = amber;
    eye.castShadow = false;
    facet(K, features, wool, s * 0.39, 0.46, 0.25, 0.32, 0.26, 0.33, 3);
  }
  facet(K, features, "#fff6df", 0, 0.57, 0.31, 0.39, 0.34, 0.37, 5);
  const strap = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.54, -0.38, 0.18),
    new THREE.Vector3(0, -0.84, 0.94),
    new THREE.Vector3(0.54, -0.38, 0.18),
  );
  K.mesh(new THREE.TubeGeometry(strap, 16, 0.036, 8), K.m(BARK), mane);
  const bell = joint(mane, 0, -0.67, 0.57);
  K.rbox(0.105, 0.145, 0.12, 0.04, BARK, bell, 0, 0.04, 0.013);
  K.cyl(0.113, 0.185, 0.235, GOLD, bell, 0, -0.11, 0, 8);
  K.cyl(0.204, 0.204, 0.064, "#ffcf53", bell, 0, -0.24, 0, 8);
  K.rbox(0.134, 0.125, 0.127, 0.05, BARK, bell, 0, -0.309, 0);
  const legs = sides.flatMap((s) => sides.map((front) => {
    const foot = joint(ram, s * 0.55, 0.72, front * 0.59);
    K.cyl(0.128, 0.102, 0.59, dark, foot, 0, -0.3, 0, 8);
    K.rbox(0.3, 0.24, 0.38, 0.067, "#372825", foot, 0, -0.6, 0.04);
    return { foot, front };
  }));
  return (wake, t, strike) => {
    ram.scale.setScalar(mix(0.55, 1, wake));
    ram.rotation.y = 1.2 * (1 - wake);
    body.position.y = 1.15 + 0.038 * Math.sin(t * 3.4) - 0.18 * strike;
    neck.rotation.x = (1 - wake) * (0.81 + 0.16 * Math.sin(t * 2)) + strike * 0.66;
    face.scale.setScalar(mix(0.58, 1, wake));
    features.visible = wake > 0.24;
    mane.scale.setScalar(wake);
    bell.rotation.z = 0.16 * Math.sin(t * 3.4) + 0.49 * strike;
    for (const { foot, front } of legs) foot.rotation.x = front * (0.85 * Math.sin(wake * Math.PI) - 0.53 * strike);
  };
}

function crab(K, root) {
  const pile = joint(root);
  pile.rotation.y = 0.7;
  for (const [y, z] of [[0.285, -0.29], [0.285, 0.29], [0.815, 0]]) {
    K.rbox(1.87, 0.57, 0.57, 0.105, TIMBER, pile, 0, y, z);
    for (const s of sides) {
      K.rbox(0.109, 0.46, 0.46, 0.053, "#f6c58a", pile, s * 0.89, y, z);
      K.rbox(0.145, 0.604, 0.604, 0.09, TEAL, pile, s * 0.57, y, z);
    }
  }
  leaf(K, pile, 0.24, 1.08, 0, 0.91);
  const limbs = joint(root);
  K.rbox(1.49, 0.49, 0.95, 0.19, BARK, limbs, 0, 0.492, 0);
  const eyes = mask(K, limbs, 0, 0.45, 0.58, 1.12, "crab").g;
  const claws = sides.map((s) => {
    const arm = joint(limbs, s * 0.73, 0.61, 0);
    K.rbox(0.65, 0.18, 0.23, 0.07, BARK, arm, s * 0.32, 0, 0);
    const palm = joint(arm, s * 0.68, 0, 0);
    K.cyl(0.125, 0.125, 0.39, "#f7c178", palm, 0, 0, 0, 10).rotation.x = Math.PI / 2;
    for (const dir of sides) {
      const finger = joint(palm);
      finger.rotation.z = dir * 0.61;
      K.rbox(0.235, 0.46, 0.31, 0.06, TIMBER, finger, 0, 0.24, 0);
      K.rbox(0.165, 0.29, 0.27, 0.05, TIMBER, finger, dir * 0.09, 0.52, 0).rotation.z = -dir * 0.98;
    }
    const legs = [-1, 0, 1].map((i) => {
      const leg = joint(limbs, s * 0.51, 0.48, i * 0.28);
      leg.rotation.y = -s * i * 0.65;
      K.rbox(0.49, 0.15, 0.15, 0.05, BARK, leg, s * 0.21, -0.1, 0).rotation.z = -s * 0.43;
      K.cyl(0.092, 0.033, 0.35, BARK, leg, s * 0.49, -0.33, 0, 6).rotation.z = s * 0.46;
      return leg;
    });
    return { arm, palm, legs, s };
  });
  return (wake, t, strike) => {
    limbs.scale.setScalar(Math.max(0.001, wake));
    eyes.visible = wake > 0.58;
    pile.position.y = (0.65 + 0.026 * Math.cos(t * 4)) * wake;
    root.position.x = wake * (0.13 * Math.sin(2 * t) + 0.28 * strike);
    for (const { s, arm, palm, legs } of claws) {
      arm.rotation.z = s * (s * 0.32 + 0.22 * Math.sin(t * 3 + s) + strike * 0.65);
      palm.rotation.z = -s * 0.68;
      legs.forEach((leg, i) => { leg.rotation.z = s * 0.19 * Math.max(0, Math.sin(t * 6 + i * 3 + s)); });
    }
  };
}

function tree(K, root) {
  const trunk = joint(root, 0, 0.49, 0);
  K.cyl(0.39, 0.46, 0.67, BARK, trunk, 0, 0.29, 0, 8);
  const eyes = mask(K, trunk, 0, 0.434, 0.64, 1.09, "tree").g;
  const crown = joint(trunk, 0, 0.55, 0);
  const main = facet(K, crown, GOLD, -0.12, 0.69, -0.04, 1.53, 1.01, 1.09, 2);
  // 切平樹冠下緣，留下眼睛的凹槽。
  const pos = main.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, Math.max(-0.69, pos.getY(i)));
  main.geometry.computeVertexNormals();
  facet(K, crown, "#f6a41d", 0.97, 0.53, -0.04, 0.71, 0.54, 0.72, 3);
  leaf(K, crown, 0.17, 1.51, 0, 1.37);
  const limbs = sides.map((s) => {
    const foot = joint(root, s * 0.239, 0.54, 0);
    K.rbox(0.41, 0.56, 0.47, 0.091, BARK, foot, 0, -0.27, 0);
    const arm = joint(trunk, s * 0.36, 0.21, 0);
    K.cyl(0.126, 0.082, 0.46, BARK, arm, 0, -0.21, 0, 7);
    if (s === 1) facet(K, arm, GOLD, 0, -0.51, 0, 0.088, 0.15, 0.06);
    return { s, foot, arm };
  });
  return (wake, t, strike) => {
    const step = Math.sin(t * 3.2) * wake;
    eyes.visible = wake > 0.2;
    trunk.rotation.z = -0.085 * step + wake * 0.055;
    crown.rotation.z = 0.11 * wake - 0.05 * step;
    trunk.position.y = 0.49 + 0.047 * Math.abs(step);
    for (const { s, foot, arm } of limbs) {
      foot.rotation.x = -Math.max(0, step * s) * 0.79;
      foot.position.x = s * (0.164 + wake * 0.115);
      arm.rotation.z = s * wake * (0.97 + strike);
      arm.rotation.x = 0.49 * step * s;
    }
  };
}

function wheel(K, root) {
  const rotor = joint(root, 0, 1.23, 0);
  const rim = new THREE.Shape();
  rim.absarc(0, 0, 1.04, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.87, 0, Math.PI * 2, true);
  rim.holes.push(hole);
  K.mesh(new THREE.ExtrudeGeometry(rim, { depth: 0.49, bevelSize: 0.024, bevelThickness: 0.024, bevelSegments: 1, curveSegments: 20 }), K.m(TIMBER), rotor, 0, 0, -0.245);
  for (let i = 0; i < 8; i++) {
    const spoke = joint(rotor);
    spoke.rotation.z = i * Math.PI / 4;
    K.rbox(0.114, 0.8, 0.31, 0.023, TIMBER, spoke, 0, 0.56, 0);
    K.rbox(0.39, 0.21, 0.68, 0.049, TEAL, spoke, 0, 1.112, 0);
  }
  K.cyl(0.507, 0.507, 0.81, TIMBER, rotor, 0, 0, 0, 24).rotation.x = Math.PI / 2;
  K.bake(rotor, []);
  const eyes = mask(K, root, 0, 1.23, 0.42, 0.83, "wheel").g;
  const drops = [0, 1, 2].map(() => facet(K, root, "#7ce1db", 0, 0, 0, 1, 1, 1));
  const fins = sides.map((s) => facet(K, root, TEAL, s * 1.13, 1.22, 0.39, 0.38, 0.14, 0.16));
  return (wake, t, strike) => {
    eyes.visible = wake > 0.4;
    rotor.rotation.z = t * 0.54 + wake * 5.8 + strike * 2.6;
    root.rotation.y = mix(0, 0.31 + 0.09 * Math.sin(t * 2), wake);
    root.rotation.z = -0.16 * Math.sin(t * 2) * wake;
    root.position.x = 1.23 * Math.sin(root.rotation.z);
    drops.forEach((drop, i) => {
      const u = (t * 0.93 + i / drops.length) % 1;
      const s = 0.078 * Math.sin(u * Math.PI) * wake;
      drop.scale.set(s, s * 1.38, s);
      drop.position.set(0.59 + u * 0.86, 0.096 + 0.55 * Math.sin(Math.PI * u), 0.27);
      drop.rotation.z = u - 0.8;
      drop.visible = wake > 0.1;
    });
    fins.forEach((fin, i) => {
      fin.visible = wake > 0.56;
      fin.rotation.z = (i ? 1 : -1) * (0.39 * Math.sin(t * 5) - strike);
    });
  };
}

function pebble(K, root) {
  const rock = joint(root);
  facet(K, rock, "#a99888", 0, 0.85, -0.15, 1.25, 0.88, 0.98, 4);
  K.rbox(1.8, 1.06, 1.16, 0.34, ROCK, rock, 0, 0.75, 0.26);
  const eyes = mask(K, rock, 0, 0.75, 0.91, 1.34, "pebble").g;
  facet(K, rock, MOSS, -0.15, 1.49, 0, 0.86, 0.29, 0.7);
  facet(K, rock, MOSS, 0.46, 1.39, 0.38, 0.36, 0.23, 0.34);
  leaf(K, rock, -0.36, 1.68, 0);
  for (const s of sides) {
    K.rbox(0.56, 0.47, 0.73, 0.12, ROCK, root, s * 0.53, 0.234, 0.12);
    K.rbox(0.56, 0.62, 0.76, 0.13, ROCK, rock, s * 1.01, 0.33, 0.57).rotation.z = s * 0.17;
  }
  return (wake, t, strike) => {
    eyes.visible = wake > 0.48;
    rock.position.y = wake * (0.31 + 0.052 * Math.sin(t * 2.2)) - strike * 0.2;
    rock.rotation.y = wake * 0.25 * Math.sin(t * 1.5);
  };
}

function gate(K, root) {
  const lintel = joint(root, 0, 2.74, 0);
  K.rbox(3.38, 0.87, 0.94, 0.16, SAND, lintel, 0, 0, 0);
  const eyes = mask(K, lintel, 0, 0, 0.54, 1.45, "gate").g;
  facet(K, lintel, MOSS, 0.95, 0.43, 0, 0.65, 0.16, 0.52);
  leaf(K, lintel, 1.07, 0.5, 0);
  const legs = sides.map((s) => {
    const leg = joint(root, s * 1.124, 2.35, 0);
    K.rbox(0.62, 1.02, 0.69, 0.065, SAND, leg, 0, -0.5, 0);
    const knee = joint(leg, 0, -1, 0);
    K.rbox(0.655, 1, 0.72, 0.07, SAND, knee, 0, -0.49, 0);
    K.rbox(0.79, 0.41, 0.99, 0.066, SAND, knee, 0, -1.145, 0.08);
    return { leg, knee, s };
  });
  return (wake, t, strike) => {
    const step = wake * Math.sin(t * 2.7);
    eyes.visible = wake > 0.33;
    lintel.rotation.z = step * 0.083;
    for (const { leg, knee, s } of legs) {
      const lift = Math.max(0, step * s);
      leg.rotation.x = -0.73 * lift;
      leg.rotation.z = s * wake * 0.08;
      knee.rotation.x = lift * 0.39;
      leg.position.y = 2.35 + s * step * 0.068;
    }
    lintel.position.y = 2.74 - strike * 0.33;
  };
}

// 三塊石甲共用一道青綠礦脈。兩邊貼著肋骨，正中央的石鎖最厚、最後才碎。
function armor(K, torso, parts) {
  const vein = K.m("#63eee0", { top: "#b6fff1", right: "#39c4be", noShade: true });
  parts.shields = [0, -1, 1].map((s) => {
    const slab = joint(torso, s * 2.23, s ? 2.16 : 1.85, s ? 2.34 : 2.72);
    slab.rotation.set(-0.09, s * 0.31, -s * 0.11);
    const width = s ? 1.94 : 2.48;
    const block = (h, y, color, depth, radius) =>
      K.rbox(width, h, depth, radius, color, slab, 0, y, 0);
    block(s ? 2.38 : 3, 0, "#816959", 1.1, 0.25);
    block(s ? 1.06 : 1.45, s ? 0.72 : 0.85, "#d6bea2", 1.47, 0.21);
    block(s ? 1.09 : 1.35, s ? -0.68 : -0.88, ROCK, 1.42, 0.24);
    block(0.43, 0, "#357e78", 1.27, 0.09);
    block(0.21, 0, TEAL, 1.31, 0.04).material = vein;
    if (s) {
      const moss = joint(slab, s * 0.44, 1.15, 0.23);
      facet(K, moss, MOSS, 0, 0, 0, 0.63, 0.23, 0.67, s > 0 ? 2 : 3);
      if (s > 0) leaf(K, moss, 0.23, 0.04, 0.3, 0.83);
      K.rbox(0.46, 0.54, 0.31, 0.09, MOSS, moss, -s * 0.12, -0.09, 0.44);
    } else {
      const lock = joint(slab, 0, 0, 0.68);
      lock.rotation.z = Math.PI / 4;
      K.rbox(1.39, 1.39, 0.44, 0.13, "#947962", lock, 0, 0, 0);
      K.rbox(1.15, 1.15, 0.39, 0.11, "#40645c", lock, 0, 0, 0.12);
      K.rbox(0.84, 0.84, 0.36, 0.09, TEAL, lock, 0, 0, 0.24).material = vein;
      K.rbox(0.46, 0.46, 0.28, 0.055, "#366b63", lock, 0, 0, 0.34);
    }
    return slab;
  });

  const plate = parts.plate = joint(torso, 0, 1.83, 1.98);
  for (const s of sides) {
    const half = joint(plate, s * 0.67, 0, 0);
    K.rbox(1.33, 2.7, 0.68, 0.21, "#947b65", half, 0, 0, 0);
  }

  // 胸腔由不規則斷面圍出，岩漿從石塊之間透出來。核心是獨立的發光方塊。
  const socket = parts.socket = joint(torso, 0, 1.85, 1.76);
  K.rbox(3.39, 3.23, 0.49, 0.24, "#663728", socket, 0, 0, 0);
  K.rbox(2.84, 2.73, 0.52, 0.25, "#462a28", socket, 0, 0, 0.08);
  const molten = K.m("#ff9125", { top: "#ffbc35", right: "#fb5723", noShade: true });
  for (const s of sides) {
    const rib = joint(socket, s * 1.91, 0, 0.57);
    rib.rotation.z = -s * 0.14;
    for (const [y, w, h, tilt, color] of [
      [1.13, 1.85, 0.91, 0.27, ROCK], [0.13, 1.33, 0.97, 0.04, "#a17e64"],
      [-0.87, 1.68, 0.95, -0.25, "#ba9473"], [-1.36, 2.24, 0.68, -0.25, "#99735d"],
    ]) {
      const rock = joint(rib, 0, y, 0);
      rock.rotation.set(-0.15, s * 0.32, s * tilt);
      K.rbox(w, h, 0.85, 0.14, color, rock, 0, 0, 0);
      if (y > -1) K.rbox(w * 0.81, 0.15, 0.54, 0.065, GOLD, rock, -s * 0.05, -h * 0.5, -0.04).material = molten;
      const edge = K.rbox(0.26, h * 0.78, 0.75, 0.1, "#773921", rock, -s * w * 0.49, 0, -0.04);
      edge.material = K.m("#974226", { right: "#7a3728", noShade: true });
    }
  }
  const core = parts.core = joint(socket, 0, 0, 0.82);
  const ember = K.rbox(1.29, 1.29, 1.29, 0.14, GOLD, core, 0, 0, 0);
  ember.material = K.m("#ffbb26", { top: "#fffa98", right: "#ff731b", noShade: true });
  ember.castShadow = false;
  // 斷開的青色礦脈在核心上重新接起，變成熾白的熔岩帶。
  const seam = K.rbox(1.315, 0.15, 1.315, 0.07, GOLD, core, 0, 0, 0);
  seam.material = K.m("#fffad4", { top: "#ffffdf", right: "#ffdf5e", noShade: true });
  seam.castShadow = false;
  const sparks = Array.from({ length: 8 }, (_, i) => {
    const size = 0.08 + (i % 3) * 0.04;
    const chip = K.box(size, size, size, GOLD, socket, 0, 0, 0);
    chip.material = molten;
    chip.castShadow = false;
    return chip;
  });
  return (t) => {
    socket.visible = !plate.visible;
    if (!socket.visible) return;
    core.position.y = 0.12 * Math.sin(t * 2.6);
    core.rotation.set(0.64, 0.72 + 0.24 * Math.sin(t * 1.3), 0.42, "ZXY");
    core.scale.setScalar(0.97 + 0.04 * Math.sin(t * 4));
    sparks.forEach((chip, i) => {
      const k = (t * 0.47 + 0.382 * i) % 1;
      const x = 0.84 + 0.36 * Math.sin(i + k * 3);
      chip.position.set(i % 2 ? x : -x, -1.18 + k * 2.68, 1.51);
      chip.scale.setScalar(Math.sin(k * Math.PI));
      chip.rotation.z = i + t * 1.88;
    });
  };
}

// 巨人伏在山裡，醒來時兩臂撐地、頭轉正，胸口與肩膀一起升起。
function giant(K, root, parts) {
  const rise = joint(root);
  const head = joint(rise, 0, 5.45, 0);
  K.rbox(6.5, 4.3, 4.9, 0.91, ROCK, head, 0, 0, 0);
  const visor = mask(K, head, 0, -0.42, 2.64, 5.49, "giant");
  facet(K, head, MOSS, -0.42, 2, 0, 2.73, 0.46, 2.18, 3);
  facet(K, head, MOSS, 1.4, 2, 0.2, 1.31, 0.37, 1.45, 2);
  K.cyl(0.12, 0.2, 1, BARK, head, -1, 2.76, 0);
  facet(K, head, "#ef842d", -1, 3.84, 0, 1.03, 0.99, 1.04);
  K.pine(head, 1.08, -0.7, 0.78, 2.16);
  const torso = joint(rise);
  K.rbox(6.5, 4.15, 4.21, 0.65, "#a48c78", torso, 0, 1.75, -0.48);
  for (const s of sides) {
    K.rbox(2.71, 2.62, 3.39, 0.42, ROCK, root, s * 1.62, 1.22, 0);
    K.rbox(1.65, 3.25, 1.16, 0.3, ROCK, torso, s * 2.25, 2.1, 1.46).rotation.z = -s * 0.11;
  }
  const animateArmor = armor(K, torso, parts);
  const hands = sides.map((s) => {
    const arm = joint(root, s * 4.53, 0, 0);
    K.rbox(3.13, 3, 3.96, 0.58, ROCK, arm, 0, 0, 0);
    facet(K, arm, MOSS, 0, 1.47, 0, 1.5, 0.36, 1.64, 4);
    const hand = joint(arm);
    K.rbox(3.4, 1.76, 2.31, 0.4, ROCK, hand, 0, 0, 0);
    for (const i of [-1, 0, 1]) {
      K.rbox(1.08, 1.35, 2.24, 0.24, ROCK, hand, i * 1.1, -0.18, 1.14 - Math.abs(i) * 0.18).rotation.x = 0.24;
    }
    K.rbox(1.05, 1.19, 1.76, 0.27, ROCK, hand, -s * 1.81, -0.27, 0.35).rotation.y = -s * 0.39;
    return { arm, hand, s };
  });
  return (wake, t, strike) => {
    const breath = Math.sin(t * 1.42) * 0.06;
    rise.position.y = mix(-2.54, 1.56, wake) + breath;
    head.rotation.z = 0.325 * (1 - wake);
    head.rotation.x = -0.075 * (1 - wake);
    head.position.z = 1.18 - wake;
    head.scale.setScalar(1.19 - 0.19 * wake);
    torso.visible = wake > 0.08;
    animateArmor(t);
    visor.open.visible = wake > 0.46;
    for (const { arm, hand, s } of hands) {
      const lift = s > 0 ? strike : 0;
      arm.position.y = 1.52 + wake * 3.13 + breath;
      arm.rotation.x = -lift * 1.38;
      hand.position.set(0, -0.32 - wake * 1.56, 3.56 - wake * 1.6);
      hand.rotation.y = -s * 0.28;
      hand.rotation.x = -0.04 + wake * 0.59;
    }
  };
}

export const guardians = { crab, sheep, tree, wheel, pebble, gate, giant };
