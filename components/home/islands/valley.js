import * as THREE from "three";

// 地塊邊界落在整格，單格物件與直軌中線落在半格。
export const CELL = 5;
const RIVER = -2.5, BRIDGE = 2.5, TUNNEL = -5.5;

// 溪面和瀑布共用一個側剖面，沿島緣圓滑轉向，水幕貼著地基落下。fall 是瀑布落到多深
export function stream({ mesh, m, rbox }, root, { x = RIVER * CELL, north = -5 * CELL, south = 5 * CELL, fall = 10 } = {}) {
  const lip = south + 1;
  const water = m("#7fc4e8", { top: "#9fd6f2", right: "#66b4de" });
  const section = new THREE.Shape();
  section.moveTo(north, -1.25);
  section.lineTo(south - .2, -1.25);
  section.quadraticCurveTo(lip, -1.25, lip, -2.45);
  section.lineTo(lip, -fall);
  section.lineTo(south, -fall);
  section.lineTo(south, -1.8);
  section.lineTo(north, -1.8);
  section.closePath();
  const geo = new THREE.ExtrudeGeometry(section, { depth: CELL, bevelEnabled: false, curveSegments: 8 });
  mesh(geo.rotateY(-Math.PI / 2), water, root, x + CELL / 2, 0, 0);

  const glints = new THREE.Group();
  root.add(glints);
  const lines = [[-1.6, 1.9, .22], [-.9, 1.2, .65], [.55, 2.5, .42], [1.5, 1.5, .81]]
    .map(([dx, length, offset]) => {
      const line = rbox(.18, length, .09, .045, "#d6f3fc", glints, x + dx, 0, lip);
      line.castShadow = false;
      return { line, offset };
    });
  function flow(t) {
    for (const { line, offset } of lines) {
      const u = (t * .75 + offset) % 1;
      line.position.y = -2.45 - u * (fall - 2.45);
      line.scale.y = Math.max(.001, Math.sin(u * Math.PI));
    }
  }
  flow(0);
  // lines、fall：匯出給自己的引擎用（scripts/launcher/export-home.mjs）
  return { glints, flow, lines, fall };
}

/** 草地台地：x、z、w、d 是格數，bottom、top 是高度 */
export function terraces({ mesh, slab, m }, root, scale = 1) {
  // 格線照世界座標畫：整塊地景縮放時，格子大小要跟著算
  const grass = m("#5fb088", { top: "#80cba7", checker: { size: CELL * scale, color: "#76c49f" } });
  const earth = m("#a66a4a");
  return (x, z, w, d, bottom, top, radius) => {
    const cx = (x + w / 2) * CELL, cz = (z + d / 2) * CELL;
    const layer = (y, h, material) => mesh(slab(w * CELL, d * CELL, h, radius), material, root, cx, y, cz);
    layer(bottom, top - bottom - .7, earth);
    layer(top - .7, .7, grass);
  };
}

/** 軌道過溪的木橋，x、z 是橋心 */
export function bridge({ box, rbox, cyl }, root, x, z) {
  box(CELL, .56, 4.7, "#935d40", root, x, -.56, z);
  for (let i = -2; i <= 2; i++) rbox(.96, .28, CELL, .07, "#c58a5f", root, x + i, -.14, z);
  for (const dx of [-2, 2]) for (const dz of [-2.2, 2.2])
    cyl(.26, .32, 1.8, "#935d40", root, x + dx, -.9, z + dz, 8);
}

/** 開場那一角：整塊梯田的最上層。scale 是整塊地景的縮放，fall 是瀑布落到下一層的深度 */
export function valley(K, root, keep, hole, die, machine, { scale, fall }) {
  const { mesh, m, pine, rock } = K;
  const waterfall = stream(K, root, { fall });
  const terrace = terraces(K, root, scale);
  terrace(-7, -5, 4, 10, -1.8, 0, 3.5);
  terrace(-2, -5, 9, 10, -1.8, 0, 3.5);
  terrace(-2, -4, 3, 3, 0, 3.2, 3);
  terrace(1, -5, 5, 3, 0, 2.1, 2.6);
  terrace(3, -5, 3, 2, 2.1, 4.4, 2.6);
  terrace(-6, 3, 2, 2, 0, 1.7, 2.4);
  keep.position.set(-.5 * CELL, 3.2, -2.5 * CELL);
  hole.position.set(TUNNEL * CELL, 0, -2.5 * CELL);
  hole.rotation.y = -Math.PI / 2;
  die.position.set(2 * CELL, die.position.y, 4 * CELL);
  die.rotation.set(0, 0, 0);
  for (const [x, z, s, y] of [
    [-5.5, 4.5, 2.1, 1.7], [-4.5, 3.5, 1.65, 1.7],
    [1.5, -2.5, 1.6, 2.1], [2.5, -2.5, 2.4, 2.1], [3.5, -3.5, 1.8, 4.4],
    [3.5, 1.5, 2, 0], [4.5, 2.5, 1.4, 0],
  ]) pine(root, x * CELL, z * CELL, s, y);

  for (const [x, z, s, y] of [
    [-4.5, .5, 1.8, 0], [-3.5, -.5, 1.2, 0],
    [-1.5, -.5, 1.65, 0], [-.5, -.5, 1.1, 0],
    [4.5, -2.5, 1.35, 2.1], [-3.5, 4.5, 1.45, 0],
    [2.5, 1.5, 1.25, 0],
  ]) rock(root, x * CELL, z * CELL, s, y);

  // 機身連同前方的出蛋口剛好一格，罩內只放幾顆看得清楚的扭蛋。
  machine.root.position.set(4.5 * CELL, 4.4, -3.5 * CELL);
  machine.root.scale.setScalar(CELL / 10.2);
  machine.shineG.rotation.y = -.95;
  const capsule = new THREE.SphereGeometry(1.33, 10, 8);
  for (const [dx, dy, dz, color] of [
    [-1.5, -2, 1.6, "#4a86c9"], [1.5, -2, 1.6, "#f2b632"],
    [-1.5, -2, -1.4, "#fff3dc"], [1.5, -2, -1.4, "#e2583a"],
    [0, .35, 1.4, "#e2583a"], [-1.5, .4, -1, "#f2b632"], [1.5, .4, -1, "#4a86c9"],
  ]) mesh(capsule, m(color), machine.root, dx, machine.CY + dy, dz);

  bridge(K, root, RIVER * CELL, BRIDGE * CELL);
  return { waterfall };
}
