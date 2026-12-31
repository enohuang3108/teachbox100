import * as THREE from "three";

// 首頁開場的尖塔城堡。城門朝 +Z，共用城堡戰紅隊的牆、屋頂與旗幟材質。
export function homeCastle(K, team) {
  const castle = new THREE.Group();
  const { mesh, m, slab } = K;
  const { stonePlain: wall, roof, flag } = team.M;
  const trim = m(team.stoneTop), wood = m("#a8744c"), iron = m("#3b4560");
  const recess = m("#4a3028", { right: "#39241e" }), gold = m("#f2c14e");
  const ivy = m("#4c9a68", { top: "#6fbf88" });
  const add = (geo, mat, x, y, z) => mesh(geo, mat, castle, x, y, z);
  const block = (w, h, d, mat, x, y, z, r = .1) => add(slab(w, d, h, r), mat, x, y, z);
  const round = (rt, rb, h, mat, x, y, z) => add(new THREE.CylinderGeometry(rt, rb, h, 16), mat, x, y + h / 2, z);
  const ball = (r, mat, x, y, z) => add(new THREE.IcosahedronGeometry(r, 0), mat, x, y, z);
  const sides = [-1, 1];

  function pennant(x, y, z, height = 2) {
    round(.065, .07, height, iron, x, y, z);
    ball(.15, gold, x, y + height, z);
    const banner = new THREE.Shape();
    banner.moveTo(0, 0);
    banner.bezierCurveTo(.55, .22, 1.15, -.16, 1.85, .03);
    banner.lineTo(1.77, -.85);
    banner.bezierCurveTo(1, -1, .62, -.68, 0, -.86);
    add(new THREE.ExtrudeGeometry(banner, { depth: .08, bevelEnabled: false, curveSegments: 5 }), flag, x, y + height - .14, z).scale.setScalar(height > 3 ? 1.42 : 1);
  }

  function arch(w, h) {
    const r = w / 2, shape = new THREE.Shape();
    shape.moveTo(-r, 0);
    shape.lineTo(r, 0);
    shape.absarc(0, h - r, r, 0, Math.PI, false);
    shape.closePath();
    return shape;
  }
  function relief(shape, depth, mat, x, y, z) {
    return add(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 }), mat, x, y, z);
  }
  function slit(x, y, z) {
    relief(arch(.46, 1.3), .12, recess, x, y, z - .08);
  }
  function merlons(x, y, z, n, pitch) {
    for (let i = 0; i < n; i++) block(.57 * pitch, .84, .75, wall, x + (i - (n - 1) / 2) * pitch, y, z);
  }
  function standard(x, y, z, w) {
    const cloth = new THREE.Shape();
    cloth.moveTo(-w / 2, 0); cloth.lineTo(w / 2, 0);
    cloth.lineTo(w / 2, -1.5 * w); cloth.lineTo(0, -1.86 * w);
    cloth.lineTo(-w / 2, -1.5 * w); cloth.closePath();
    relief(cloth, .1, flag, x, y, z + .06);
    block(w + .35, .14, .18, gold, x, y, z + .13);
    add(new THREE.BoxGeometry(w * .34, w * .34, .1).rotateZ(Math.PI / 4), gold, x, y - .79 * w, z + .18);
  }
  // 城門下方挖空，鐵閘拉起在牆內，吊橋架在牆外。
  function gatehouse(z) {
    const front = z + .78;
    const face = new THREE.Shape();
    face.moveTo(-4.65, 0); face.lineTo(-1.62, 0);
    face.absarc(0, 2.1, 1.62, Math.PI, 0, true);
    face.lineTo(1.62, 0); face.lineTo(4.65, 0);
    face.lineTo(4.65, 4.72); face.lineTo(-4.65, 4.72); face.closePath();
    relief(face, 1.56, wall, 0, .3, z - .78);
    block(8, .23, 1.78, trim, 0, 4.78, z);
    merlons(0, 5.02, z + .37, 5, 1.29);
    for (const s of sides) block(.38, 2.1, .22, trim, s * 1.81, .3, front + .08);
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * i / 9;
      const stone = new THREE.RingGeometry(1.62, i === 4 ? 2.18 : 2, 4, 1, a + .012, Math.PI / 9 - .024);
      add(stone, trim, 0, 2.4, front + .14);
    }
    relief(arch(3.36, 3.88), .14, recess, 0, .28, front - .65);
    for (let i = -2; i <= 2; i++) {
      const x = i * .57, y = 2.55;
      block(.13, 4.07 - y, .13, iron, x, y, front - .09, .03);
      add(new THREE.ConeGeometry(.15, .32, 4).rotateZ(Math.PI), iron, x, y - .13, front - .09);
    }
    block(3.2, .14, .16, iron, 0, 2.92, front - .1);
    const length = 6.87 - front;
    for (let i = 0; i < 6; i++) block(3.08, .24, length / 6 - .04, wood, 0, .14, front + length * (i + .5) / 6, .035);
    for (const s of sides) {
      const cable = new THREE.LineCurve3(new THREE.Vector3(s * 1.84, 2.13, front + .17), new THREE.Vector3(s * 1.47, .38, 6.74));
      add(new THREE.TubeGeometry(cable, 1, .055, 5, false), iron, 0, 0, 0);
    }
  }
  function tower(x, z, h, r, spire = 0) {
    round(r, r, h, wall, x, 0, z);
    round(r, r + .22, 1.1, wall, x, 0, z);
    round(r + .22, r, .36, trim, x, h - .65, z);
    round(r + .22, r + .22, .32, wall, x, h - .29, z);
    if (spire) {
      round(r + .1, r + .43, .43, roof, x, h, z);
      round(.06, r + .1, spire - .43, roof, x, h + .43, z);
      ball(.16, gold, x, h + spire, z);
    } else {
      for (let i = 0; i < 8; i++) {
        const a = Math.PI * i / 4;
        block(.82, .92, .69, wall, x + (r - .12) * Math.sin(a), h, z + (r - .12) * Math.cos(a)).rotation.y = a;
      }
    }
    slit(x, h - 2.5, z + r);
  }

  // 葉片沿莖左右交錯；圓塔上的莖沿著塔面生長。
  function vine(x, y, z, height, lean, radius = 0) {
    const n = Math.ceil(Math.abs(height) / .38), path = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, dx = lean * t + .2 * Math.sin(t * Math.PI * 2);
      const depth = radius ? Math.sqrt(radius ** 2 - dx ** 2) - radius : 0;
      const p = new THREE.Vector3(x + dx, y + height * t, z + depth + .12);
      path.push(p);
      const side = i % 2 ? 1 : -1;
      const leaf = ball(.39 - t * .13, ivy, p.x + side * .21, p.y, p.z + .08);
      leaf.scale.set(1.2, .81, .54);
      leaf.rotation.z = side * .55;
    }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), n * 2, .075, 5, false), ivy, 0, 0, 0);
  }

  // 四周的城牆圍出內院，左右走道連接前後角塔。
  const front = 3.45, rear = -3.64, flank = 4.48, r = 1.8;
  block(12.6, .29, 11.6, wall, 0, 0, 0, .92);
  gatehouse(front);
  block(9, 4.5, 1.26, wall, 0, 0, rear);
  merlons(0, 4.5, rear, 6, 1.42);
  for (const s of sides) {
    const x = flank * s;
    block(1.22, 4.65, 7.2, wall, x, 0, 0);
    for (const z of [-1.55, 0, 1.55]) block(.78, .84, .89, wall, x + .22 * s, 4.65, z);
  }
  // 五座尖塔圍繞主樓，低矮的圓形城垛守住入口。
  tower(0, -2.32, 10.91, 2.12, 4.36);
  pennant(0, 15.26, -2.32);
  standard(0, 8.1, -.2, 1.13);
  for (const s of sides) {
    tower(s * flank, rear, 8.37, 1.26, 3.54);
    tower(s * 2.42, .03, 8.48, 1.22, 2.98);
    tower(s * flank, front, 6.41, 1.8);
  }
  vine(-flank, .56, front + r, 3.45, .82, r);
  vine(-flank, .63, front + r, 2.15, -.87, r);
  vine(2.18, 4.97, front + .86, -2.59, .51);
  vine(flank, .41, front + r, 1.75, .61, r);
  K.bake(castle, []);
  return castle;
}
