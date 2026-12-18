import * as THREE from "three";

// 地塊邊界落在整格，單格物件與直軌中線落在半格。
const CELL = 5;
const RIVER = -2.5, BRIDGE = 2.5, TUNNEL = -5.5;
const RAIL_TOP = .5;

// 直軌與四分之一圓都從格邊中點進出。軌條、枕木和車輪共用同一條中線。
function railway({ box }, root, scale) {
  const straight = (x, z, endX, endZ) => new THREE.LineCurve(new THREE.Vector2(x, z), new THREE.Vector2(endX, endZ));
  const bend = (x, z, from, to) => new THREE.ArcCurve(x, z, 1.5, from * Math.PI / 2, to * Math.PI / 2, to < from);
  const pieces = [
    straight(TUNNEL, -3, TUNNEL, 1),
    bend(-4, 1, 2, 1),
    straight(-4, BRIDGE, 0, BRIDGE),
    bend(0, 1, 1, 0),
    bend(3, 1, 2, 3),
    straight(3, -.5, 7, -.5),
  ];
  const route = new THREE.CurvePath();
  for (const piece of pieces) {
    route.add(piece);
    const ties = Math.round(piece.getLength() * 3);
    for (let i = 0; i < ties; i++) {
      const t = (i + .5) / ties, p = piece.getPoint(t), d = piece.getTangent(t);
      box(.56, .22, 4.35, "#a8744c", root, p.x * CELL, .11, p.y * CELL).rotation.y = -Math.atan2(d.y, d.x);
    }
    const steps = piece.isLineCurve ? 1 : 18;
    for (const side of [-1, 1]) {
      const rail = (t) => {
        const p = piece.getPoint(t).multiplyScalar(CELL), d = piece.getTangent(t);
        return p.addScaledVector(new THREE.Vector2(-d.y, d.x), side * .3 * scale);
      };
      let a = rail(0);
      for (let i = 1; i <= steps; i++) {
        const b = rail(i / steps);
        box(a.distanceTo(b) + .02, .28, .34, "#3b4560", root, (a.x + b.x) / 2, RAIL_TOP - .14, (a.y + b.y) / 2)
          .rotation.y = -Math.atan2(b.y - a.y, b.x - a.x);
        a = b;
      }
    }
  }
  const length = route.getLength() * CELL;
  return {
    length,
    start: (route.getCurveLengths()[1] + 3) * CELL,
    place(car, distance) {
      const t = distance / length, p = route.getPoint(t), d = route.getTangent(t);
      car.position.set(p.x * CELL, RAIL_TOP - .14 * scale, p.y * CELL);
      car.rotation.y = -Math.atan2(d.y, d.x);
    },
  };
}

// 溪面和瀑布共用一個側剖面，沿島緣圓滑轉向，水幕貼著地基落下。
function stream({ mesh, m, rbox }, root) {
  const x = RIVER * CELL, edge = 5 * CELL, lip = edge + 1;
  const water = m("#7fc4e8", { top: "#9fd6f2", right: "#66b4de" });
  const section = new THREE.Shape();
  section.moveTo(-edge, -1.25);
  section.lineTo(edge - .2, -1.25);
  section.quadraticCurveTo(lip, -1.25, lip, -2.45);
  section.lineTo(lip, -10);
  section.lineTo(edge, -10);
  section.lineTo(edge, -1.8);
  section.lineTo(-edge, -1.8);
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
      line.position.y = -2.45 - u * 7.55;
      line.scale.y = Math.max(.001, Math.sin(u * Math.PI));
    }
  }
  flow(0);
  return { glints, flow };
}

export function valley(K, root, keep, hole, die, machine, scale) {
  const { mesh, slab, m, box, rbox, cyl, pine, rock } = K;
  const grass = m("#5fb088", { top: "#80cba7", checker: { size: CELL, color: "#76c49f" } });
  const earth = m("#a66a4a");

  // 同一片厚地基托住兩岸，溪水只佔一列，從橋下直通島的前緣。
  mesh(slab(70, 50, 8.2, 3.5), earth, root, 0, -10, 0);
  const waterfall = stream(K, root);
  function terrace(x, z, w, d, bottom, top, radius) {
    const cx = (x + w / 2) * CELL, cz = (z + d / 2) * CELL;
    const layer = (y, h, material) => mesh(slab(w * CELL, d * CELL, h, radius), material, root, cx, y, cz);
    layer(bottom, top - bottom - .7, earth);
    layer(top - .7, .7, grass);
  }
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

  const x = RIVER * CELL, z = BRIDGE * CELL;
  box(CELL, .56, 4.7, "#935d40", root, x, -.56, z);
  for (let i = -2; i <= 2; i++) rbox(.96, .28, CELL, .07, "#c58a5f", root, x + i, -.14, z);
  for (const dx of [-2, 2]) for (const dz of [-2.2, 2.2])
    cyl(.26, .32, 1.8, "#935d40", root, x + dx, -.9, z + dz, 8);

  return { track: railway(K, root, scale), waterfall };
}
