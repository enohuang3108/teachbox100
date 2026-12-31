// 自己引擎（components/territory-lite/）的零件：島的大小照行列數變，不能整座匯出，所以匯出一份一份的零件，由 worker 照 layout.ts 擺。
// 只在開發模式由 scripts/launcher/export-unit.mjs 叫，正式版不會用到。
import * as THREE from "three";
import { createFinale, ringGeometry } from "./finale";
import { TEAM } from "./layout";

const size = (o) => { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; return [b.max.x - b.min.x, b.max.z - b.min.z]; };

export function territoryParts({ K, tower, ground, tileGeo, tileMat, sun, cam }) {
  const scene = new THREE.Scene(), dyn = [];
  const group = () => { const g = new THREE.Group(); scene.add(g); return g; };
  scene.add(sun.clone());

  // 島底：大小差 10 的兩座相減，看每一塊跟著寬深移多少、會不會跟著變大（圓角不變，只有直邊拉長）
  const W = 20, D = 14, a = group(), b = new THREE.Group();
  ground(a, W, D); ground(b, W + 10, D + 10);
  [...a.children].forEach((o, i) => {
    const p = b.children[i], [w0, d0] = size(o), [w1, d1] = size(p);
    const round = (n) => Math.round(n * 1e5) / 1e5;
    dyn.push({ o, role: "ground", i, extra: { move: [round((p.position.x - o.position.x) / 10), round((p.position.z - o.position.z) / 10)], grow: [round((w1 - w0) / 10), round((d1 - d0) / 10)] } });
  });

  const tile = K.mesh(tileGeo(), tileMat.none, group());
  dyn.push({ o: tile, role: "tile" });
  for (const [i, team] of [TEAM.left, TEAM.right].entries()) {
    const holder = group(), t = tower(holder, team, 0, 0, i ? -0.5 : 0.6);
    // 塔會震，但自己裡面不動：照材質併起來。先擺正再併，轉的角度留在節點上
    const turn = t.rotation.y; t.rotation.y = 0; scene.updateMatrixWorld(true);
    K.bake(t, []); t.rotation.y = turn;
    dyn.push({ o: t, role: "tower", i });
  }
  const plants = { round: (g) => K.round(g, 0, 0, 1), pine: (g) => K.pine(g, 0, 0, 1), rock: (g) => { const o = K.rock(g, 0, 0, 1); o.position.y = 0; o.scale.setScalar(1); o.rotation.set(0, 0, 0); } };
  for (const [kind, make] of Object.entries(plants)) { const g = group(); make(g); dyn.push({ o: g, role: "plant", extra: { kind } }); }

  // 決勝：整群特效照名字找（finale.js 取的）；衝擊波是落地才做的，先擺三個
  const holder = group(), home = new THREE.Vector3();
  const hero = Object.assign(new THREE.Mesh(tile.geometry, tileMat.left), { home, owner: "left" });
  const none = () => {};
  createFinale({ root: holder, tiles: [hero], towers: [], target: 0, rest: 0, span: 20, dye: none, color: TEAM.left, onCast: none, onGlint: none, onImpact: none, onDone: none });
  const finale = holder.children[0], ring = ringGeometry();
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); m.name = `wave${i}`; finale.add(m); }
  dyn.push({ o: finale, role: "finale" });

  const lin = (hex) => new THREE.Color(hex).toArray();
  return {
    scene, sun, cam, dyn, mats: tileMat,
    extra: () => ({ size: [W, D], colors: Object.fromEntries(Object.entries(TEAM).map(([k, t]) => [k, { main: lin(t.main), light: lin(t.light) }])) }),
  };
}
