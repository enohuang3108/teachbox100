// 方島以 x 向右、z 向前。站位和鏡頭一起排，讓遊玩時也能看見下一個地標。
import * as THREE from "three";
import { toyTrain, tunnel } from "@/components/home/islands/models";
import { folk } from "@/components/home/islands/folk";
import { platform, sleeperWidth, stationRock, stationTrack, trackX, trackZ, trailHalfWidth } from "@/lib/quest/station";
import { facet, joint } from "./guardians";

export const summit = new THREE.Vector3(-3, 2, -11);
export const stations = {
  // 交戰點、偽裝位置、玩家站位 [x,z]。每段腳步沿著下方的弧形步道。
  crab: { at: [-9.4, 0, 11], hide: [-10.35, 0, 9.5], stop: [-13, 11], height: 2.13, width: 4.3 },
  sheep: { at: [-5.63, 0.18, 11], hide: [-8.42, 0, 13.56], stop: [-9.48, 11], height: 2.82, width: 3.86 },
  tree: { at: [-2, 0, 7], hide: [-2.7, 0, 5.5], stop: [-3.2, 11], height: 3.02, width: 3.6 },
  wheel: { at: [6, 0, 7], hide: [10.5, -0.35, 5.51], stop: [1.85, 7], height: 2.5, width: 3.62 },
  pebble: { at: [3.6, 0, 2.2], hide: [2.7, 0, 1.3], stop: [6, 5.5], height: 2.46, width: 3.44 },
  gate: { at: [6, 2, -5.39], hide: [6, 2, -6.5], stop: [6, -0.2], height: 3.77, width: 4.2 },
  giant: { at: summit.toArray(), stop: [6, -4.47], height: 12, width: 15.3 },
};

// 步道和鏡頭走同一條中線。格點前後各退一個半徑，用相切的四分之一圓接起來。
function rounded(points, radius = 1.18) {
  const path = new THREE.CurvePath();
  const vertices = points.map(([x, z]) => new THREE.Vector2(x, z));
  let cursor = vertices[0];
  for (let i = 1; i < vertices.length - 1; i++) {
    const corner = vertices[i];
    const back = vertices[i - 1].clone().sub(corner).normalize();
    const out = vertices[i + 1].clone().sub(corner).normalize();
    const entry = corner.clone().addScaledVector(back, radius);
    const center = entry.clone().addScaledVector(out, radius);
    const start = Math.atan2(-out.y, -out.x);
    const turn = out.cross(back);
    path.add(new THREE.LineCurve(cursor, entry));
    path.add(new THREE.ArcCurve(center.x, center.y, radius, start, start + turn * Math.PI / 2, turn < 0));
    cursor = corner.clone().addScaledVector(out, radius);
  }
  path.add(new THREE.LineCurve(cursor, vertices.at(-1)));
  return path;
}

const { crab, sheep, tree, wheel, pebble, gate, giant } = stations;
const riverside = [[-2, 11], [-2, 7], [6, 7]];
const hillside = [[6, 4], [3.6, 4], [3.6, 1], [6, 1]];
const walks = {
  crab: rounded([...platform, crab.stop]),
  sheep: rounded([crab.stop, sheep.stop]),
  tree: rounded([sheep.stop, tree.stop]),
  bridge: rounded([crab.stop, tree.stop]),
  wheel: rounded([tree.stop, ...riverside.slice(0, 2), wheel.stop]),
  pebble: rounded([wheel.stop, riverside[2], pebble.stop]),
  gate: rounded([pebble.stop, ...hillside, gate.stop]),
  giant: rounded([gate.stop, giant.stop]),
};

export function approach(key, short) {
  if (short && key === "tree") return walks.bridge;
  return key === "giant" && short ? walks.pebble : walks[key];
}

function railYard(K, land) {
  const mountain = tunnel(K, land, true);
  mountain.scale.setScalar(2.33);
  mountain.position.set(trackX, 0, 4.4);
  mountain.rotation.y = -Math.PI / 2;
  // 跟首頁主線一樣，直軌接四分之一圓。枕木與車身都取同一條中線的切線。
  const track = stationTrack(), V2 = THREE.Vector2;
  const length = track.getLength(), count = Math.round(length / 0.57);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count, p = track.getPoint(t), q = track.getTangent(t);
    K.box(0.19, 0.12, sleeperWidth, "#a8744c", land, p.x, 0.066, p.y).rotation.y = -Math.atan2(q.y, q.x);
  }
  for (const side of [-1, 1]) {
    let a;
    for (let i = 0; i <= count; i++) {
      const t = i / count, q = track.getTangent(t);
      const b = track.getPoint(t).addScaledVector(new V2(-q.y, q.x), side * 0.624);
      if (a) {
        K.box(a.distanceTo(b) + 0.014, 0.15, 0.13, "#3b4560", land, (a.x + b.x) / 2, 0.171, (a.y + b.y) / 2)
          .rotation.y = -Math.atan2(b.y - a.y, b.x - a.x);
      }
      a = b;
    }
  }
  K.box(0.28, 0.73, sleeperWidth, "#935d40", land, -7.93, 0.37, trackZ);
  const cars = toyTrain(K, land);
  cars.forEach((o, i) => {
    const t = 1 - (1.87 + i * 2.23) / length, p = track.getPoint(t), q = track.getTangent(t);
    o.position.set(p.x, -0.045, p.y);
    o.rotation.y = -Math.atan2(q.y, q.x);
    o.scale.setScalar(2.08);
  });
  const smoke = [0, 1, 2].map(() => facet(K, land, "#fff9df", 0, 0, 0, 1, 1, 1));
  const stop = joint(land, -13.36, 0, 9.21);
  K.rbox(3.39, 0.29, 1.67, 0.1, "#c88953", stop, 0, 0.14, 0);
  K.rbox(3.67, 0.33, 1.94, 0.07, "#e2583a", stop, 0, 2.49, 0);
  for (const s of [-1, 1]) {
    K.box(0.21, 2.26, 0.21, "#9b6f4c", stop, s * 1.39, 1.36, -0.55);
    K.box(0.18, 0.5, 0.4, "#9b6f4c", stop, s * 0.78, 0.51, 0);
  }
  K.box(2.17, 0.145, 0.54, "#bf7f40", stop, 0, 0.76, 0);
  const flock = folk(K, land);
  flock.sheep([-10, 0, 19], -0.72, { size: 0.38 });
  flock.sheep([-14.6, 0, 18.95], -2.7, { size: 0.33 });
  flock.sheep([-18.82, 0, 14.2], 0.22, { size: 0.34 });
  const sheep = flock.build();
  const chimney = new THREE.Vector3(0.29, 1.22, 0);
  cars[0].localToWorld(chimney);
  return {
    moving: [sheep.root, ...smoke],
    tick(t, dt) {
      sheep.tick(t, dt, chimney);
      smoke.forEach((p, i) => {
        const u = (t * 0.52 + i / 3) % 1;
        p.position.copy(chimney).addScaledVector(drift, u);
        p.scale.setScalar((0.21 + u * 0.59) * Math.min(1, (1 - u) * 4));
      });
    },
  };
}
const drift = new THREE.Vector3(-0.79, 1.83, 0.45);

// 兩側等距放樣。共用接點，避免彎角內側重疊、外側裂開。
function trail(K, land, y, path) {
  const positions = [], triangles = [];
  const n = Math.ceil(path.getLength() / 0.13);
  for (let i = 0; i <= n; i++) {
    const p = path.getPoint(i / n), q = path.getTangent(i / n);
    for (const side of [trailHalfWidth, -trailHalfWidth]) positions.push(p.x - q.y * side, 0, p.y + q.x * side);
    const a = i * 2;
    if (i) triangles.push(a - 2, a, a - 1, a - 1, a, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(triangles);
  geo.computeVertexNormals();
  K.mesh(geo, K.m("#f5d89f", { top: "#ffe1aa" }), land, 0, y + 0.019, 0).castShadow = false;
}

const TERRAIN_RADIUS = 1.2;

// 沿溪岸畫一整片草地，只在輪廓轉角收圓，避免相鄰地塊之間出現凹洞。
function grassland() {
  const corners = [
    [-20, -20], [9, -20], [9, 10], [12, 10], [12, -20], [20, -20],
    [20, 20], [0, 20], [0, 13], [-4, 13], [-4, -4], [-7, -4],
    [-7, 16], [-3, 16], [-3, 20], [-20, 20],
  ].map(([x, z]) => new THREE.Vector2(x, -z));
  const shape = new THREE.Shape();
  for (const [i, corner] of corners.entries()) {
    const inset = (neighbor) => neighbor.clone().sub(corner).setLength(TERRAIN_RADIUS).add(corner);
    const entry = inset(corners.at(i - 1)), exit = inset(corners[(i + 1) % corners.length]);
    if (i === 0) shape.moveTo(entry.x, entry.y);
    else shape.lineTo(entry.x, entry.y);
    shape.quadraticCurveTo(corner.x, corner.y, exit.x, exit.y);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: 0.64, bevelEnabled: false, curveSegments: 8 }).rotateX(-Math.PI / 2);
}

export function valley(K, scene) {
  const land = joint(scene);
  const turf = K.m("#935f43", { top: "#c9d07e", right: "#84533d", checker: { color: "#c1c974", size: 2 } });
  const earth = (x1, x2, z1, z2, top, bottom = -0.64) =>
    K.mesh(K.slab(x2 - x1, z2 - z1, top - bottom, TERRAIN_RADIUS), turf, land, (x1 + x2) / 2, bottom, (z1 + z2) / 2);
  K.mesh(K.slab(40, 40, 3.45, TERRAIN_RADIUS), K.m("#935f43"), land, 0, -4.08, 0);
  K.mesh(grassland(), turf, land, 0, -0.64, 0);
  // 水面延伸到兩側草地下方，讓河灣和瀑布出口貼合圓角。
  const water = (x, y, z, w, h, d) => K.box(w, h, d, "#6bc0c2", land, x, y, z);
  water(-3.5, -0.54, 7, 7, 0.4, 22);
  const lipWidth = 3 + 2 * TERRAIN_RADIUS;
  water(-1.5, -0.54, 19, lipWidth, 0.4, 2);
  water(-1.5, -2.49, 20.03, lipWidth, 4.3, 0.1);
  water(10.5, -0.54, -1, 3, 0.4, 22);
  water(10.5, 2.82, -11.92, 3, 6.36, 0.32);
  water(10.5, 5.81, -15.9, 3, 0.38, 8);
  earth(9, 12, -20, -12, 5.81);
  for (let i = 0; i < 7; i++) facet(K, land, "#b4e9df", 9.28 + i * 0.41, -0.29, -11.59 + 0.2 * Math.sin(i * 5), 0.39, 0.25, 0.51);
  const streaks = Array.from({ length: 12 }, (_, i) => {
    const o = K.rbox(0.072, 0.38 + (i % 4) * 0.126, 0.041, 0.02, "#d6f3fc", land, (i < 6 ? -2.76 : 9.24) + (i % 6) * 0.475, 0, i < 6 ? 20.09 : -11.75);
    o.castShadow = false;
    return o;
  });
  for (const [x, z] of [[-6.48, 6], [-5.5, 6.3], [-4.8, 2], [-5.2, 12.3], [-3.6, 14], [-1.2, 17.8], [10.3, -4], [11, 8.7]]) {
    K.box(0.52, 0.02, 0.09, "#d6f3fc", land, x, -0.334, z).castShadow = false;
  }
  // 山體是錯落的方台，留出巨人沉睡時伸出的手。
  for (const [x1, x2, z1, z2, h] of [
    [-14, 9, -20, -4, 2], [-20, -14, -20, -10, 2.9], [-20, -14, -10, -5, 1.5],
    [-19, -10, -19, -12, 4.49], [-15, -9, -19, -14, 6.5], [-10, 3, -20, -14, 5.3],
    [-8, -2, -20, -15, 7.7], [3, 9, -20, -11, 4.41], [4, 9, -20, -15, 6.82],
    [12, 20, -20, -9, 4.5], [12, 17, -20, -14, 6.85], [12, 20, -9, -5, 2], [16, 20, -5, 2, 1.1],
  ]) earth(x1, x2, z1, z2, h, -0.51);
  trail(K, land, 0, rounded([...platform, [-7.17, 11]]));
  trail(K, land, 0, rounded([[-3.84, 11], ...riverside, ...hillside, [6, -1.33]]));
  trail(K, land, 2, rounded([[6, -4], [6, -8.8], [1, -8.8]], 1.85));
  for (let i = 0; i < 6; i++) {
    const h = (i + 1) / 3;
    K.rbox(2.47, h, 0.54, 0.055, "#ebbe85", land, 6, h / 2, -1.48 - i * 0.46);
  }
  for (let i = 0; i < 11; i++) K.rbox(0.328, 0.19, 2.23, 0.039, "#c58a5f", land, -7.26 + 0.352 * i, 0.088, 11);
  for (const z of [9.93, 12.07]) {
    for (const x of [-7.27, -3.73]) K.rbox(0.23, 0.99, 0.23, 0.04, "#9b6f4c", land, x, 0.44, z);
    K.box(3.54, 0.15, 0.15, "#a8744c", land, -5.5, 0.74, z);
  }
  // 水輪是怪物本體，沿著磨坊的短軸滾下來。
  K.rbox(3.69, 2.75, 3.26, 0.14, "#ffe4af", land, 10.68, 1.23, 3.1);
  K.rbox(4.13, 0.35, 3.79, 0.082, "#ed8532", land, 10.68, 2.73, 3.1);
  K.box(0.15, 0.81, 0.75, "#71422e", land, 8.85, 1.44, 3.64);
  K.cyl(0.201, 0.201, 0.76, "#9b6f4c", land, 10.5, 0.91, 5.02).rotation.x = Math.PI / 2;
  for (const x of [9.58, 11.77]) {
    K.box(0.49, 0.72, 0.1, "#814329", land, x, 1.58, 4.73);
    K.box(0.66, 0.12, 0.24, "#bc6938", land, x, 1.19, 4.79);
  }
  for (const x of [8.99, 12.34]) K.box(0.25, 2.9, 0.26, "#9b6f4c", land, x, 1.05, 4.68);
  const yard = railYard(K, land);
  // 每一叢從路面也會入鏡。0 是松樹，其餘依序是橙、黃、綠。
  const foliage = ["", "#f68a32", "#ffb531", "#5c813d"];
  for (const [x, z, kind, size, y = 0] of [
    [-18, -2, 0, 1.41], [-15, -3, 1, 1.13], [-13.2, -1.6, 0, 1.62], [-10, -1, 2, 1.03],
    [-17, -8, 2, 1.2, 1.5], [-13, -16, 0, 1.36, 6.5], [-17.5, -15, 1, 1.01, 4.49],
    [-12.51, 4.42, 1, 1.13], [-9, 3.72, 0, 1.22], [-8.18, 6.08, 2, 0.96], [-8.46, 1.94, 0, 1.05],
    [-9.13, -1.2, 0, 1.36], [1.17, 1.7, 1, 0.91], [0.31, -0.47, 0, 1.28], [1.91, 3.77, 2, 0.77],
    [-12.54, -7, 2, 0.92, 2], [-11, -10.11, 0, 1.14, 2], [4.68, -10, 0, 1, 2],
    [7, -17.11, 1, 0.94, 6.82], [14.6, -16, 2, 1.22, 6.85], [18.5, -12, 0, 1.18, 4.5],
    [14.11, -7, 1, 1, 2], [13.9, -2.3, 0, 1.42], [17.61, -2, 2, 1.34, 1.1],
    [14, 5.18, 2, 0.97], [15.51, 2.62, 0, 1.71], [18.51, 4.73, 0, 1.18],
    [12.37, 12.57, 0, 1.34], [15, 13.18, 1, 1.05], [16.96, 10.38, 0, 1.4],
    [3, 15, 2, 1.03], [5, 16.15, 0, 1.1], [1.4, 17.3, 0, 0.71], [-5.5, 17.7, 1, 0.89],
  ]) {
    if (!kind) K.pine(land, x, z, size, y);
    else {
      K.cyl(0.14 * size, 0.22 * size, 1.31 * size, "#9b6f4c", land, x, y + 0.62 * size, z, 7);
      facet(K, land, foliage[kind], x, y + 1.79 * size, z, 1.09 * size, 0.97 * size, size, x);
    }
  }
  for (const [x, z, s, y = 0] of [
    [stationRock.x, stationRock.z, stationRock.size], [-8.1, 8, 0.39], [-7.98, 0, 0.68], [-8.8, 0.67, 0.35], [-16, -6, 0.7, 1.5],
    [-3.52, 9.47, 0.29], [-3.22, 9.41, 0.15], [-3.46, 2.4, 0.42], [2.2, 5.3, 0.4], [2.88, 4.91, 0.25],
    [0.5, -1, 0.68], [0.78, -2, 0.35], [7.93, -0.2, 0.62], [7.8, -8, 0.5, 2], [4, -5.8, 0.36, 2],
    [14.7, 7, 0.52], [15, 7.7, 0.3], [13, -10, 0.52, 4.5], [7, 13, 0.78], [8, 13.3, 0.39], [17, 17, 0.66],
  ]) K.rock(land, x, z, s, y);
  for (const [x, z, size] of [[-12, 6, 0.86], [-8.18, 4.95, 0.66], [-8.3, 8.8, 0.43], [-2.08, 1.11, 0.69],
    [0.18, 4.2, 0.49], [2.4, 0.4, 0.63], [7.91, -2.89, 0.81], [7.67, 2.85, 0.46], [13.8, 9, 0.86], [11.27, 14.31, 0.68]]) {
    facet(K, land, "#749347", x, size * 0.21, z, size, size * 0.74, size * 0.96);
    facet(K, land, "#60843e", x + size * 0.79, size * 0.19, z + 0.19, size * 0.69, size * 0.59, size * 0.63);
  }
  for (const [x, z] of [[-9.14, 11.37], [-11.3, 11.69], [-1.6, 9], [-2.64, 8.4], [-1.35, 6.31], [1.75, 6.57], [3.13, 3.33], [5.67, 7.81]]) {
    facet(K, land, "#e6912f", x, 0.042, z, 0.14, 0.023, 0.073).rotation.y = x;
  }
  // bake 只合併沒有頂點顏色的靜態模型。
  const moving = [...yard.moving, ...streaks];
  land.traverse((o) => { if (o.geometry?.attributes.color) moving.push(o); });
  K.bake(land, moving);
  return (t, dt) => {
    yard.tick(t, dt);
    streaks.forEach((o, i) => {
      const u = (t * 0.57 + i * 0.38) % 1;
      o.position.y = i < 6 ? -0.68 - 3.53 * u : 5.62 - 5.5 * u;
    });
  };
}
