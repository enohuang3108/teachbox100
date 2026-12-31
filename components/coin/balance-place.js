// 等值換算：石板廣場上的大天平。左盤是題目那枚錢，右盤是學生放的錢；哪邊重就往哪邊沉，一樣多就水平。
// 天平不寫數字，中間的指針只告訴你偏哪邊。
import * as THREE from "three";
import { benchAt } from "@/components/home/islands/models";
import { balanceTilt } from "@/lib/coin/balance";
import { PAN } from "@/lib/coin/boards";
import { createFlights } from "./flights";
import { moneyMint, packMoney } from "./money3d";

const RED = "#e2583a", CREAM = "#fff3dc", GOLD = "#f2c14e", IRON = "#3b4560", WOOD = "#a8744c", BLUE = "#4a86c9", LEAF = "#57ad7b", FELT = "#a9b8a2";
const DEG = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z);
/** 橫樑支點；盤子往鏡頭傾一點，躺著的錢才看得清楚；DROP 是掛勾到盤子的距離 */
const PIVOT = V(0, 10.6, 0), LEAN = 20 * DEG, DROP = 7;
/** 支點到盤子的距離；直的螢幕盤子瘦長、靠近一點（盤子大小跟著 PAN 走） */
const ARM = { wide: 7.7, tall: 5.9 };
const PLAY = {
  wide: { f: [0, 6.5, 0.6], w: 26.6, h: 11.8, el: 32, az: 0 },
  tall: { f: [0, 6.5, 0.6], w: 20.6, h: 18.2, el: 36, az: 0 },
};

/** 一串鐵鍊：一節橫、一節直 */
function chain(K, parent, a, b) {
  const way = b.clone().sub(a), n = Math.round(way.length() / 0.5), turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way.clone().normalize());
  const link = new THREE.TorusGeometry(0.24, 0.075, 6, 12).scale(0.72, 1.34, 1);
  for (let i = 0; i <= n; i++) { const o = K.mesh(link, K.m(IRON), parent, ...a.clone().addScaledVector(way, i / n).toArray()); o.quaternion.copy(turn).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), i % 2 ? Math.PI / 2 : 0)); }
}

/** 石盤：原點是上面的掛勾。bed 是放錢的平面（xy，面朝上） */
function pan(K, theme, { area, corner }) {
  const g = new THREE.Group(), dish = new THREE.Group(), { m, mesh, slab, cyl } = K, { stone, stoneTop } = theme.teams.red, w = area[0] + 1.3, d = area[1] + 1.4, r = corner + 0.6;
  dish.position.y = -DROP; dish.rotation.x = LEAN; g.add(dish);
  mesh(slab(w * 0.62, d * 0.6, 0.5, r * 0.6), m(stone), dish, 0, -1, 0); mesh(slab(w * 0.84, d * 0.82, 0.4, r * 0.8), m(stone), dish, 0, -0.6, 0);
  mesh(slab(w, d, 0.5, r), m(stone, { top: stoneTop }), dish, 0, -0.26, 0);
  // 盤緣一圈高起來，裡面鋪一層布
  const round = (s, a, b, q) => { s.moveTo(-a + q, -b); s.lineTo(a - q, -b); s.quadraticCurveTo(a, -b, a, -b + q); s.lineTo(a, b - q); s.quadraticCurveTo(a, b, a - q, b); s.lineTo(-a + q, b); s.quadraticCurveTo(-a, b, -a, b - q); s.lineTo(-a, -b + q); s.quadraticCurveTo(-a, -b, -a + q, -b); return s; };
  const ring = round(new THREE.Shape(), w / 2, d / 2, r); ring.holes.push(round(new THREE.Path(), w / 2 - 0.5, d / 2 - 0.5, r - 0.4));
  mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.42, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 10 }).rotateX(-Math.PI / 2), m(stone, { top: stoneTop }), dish, 0, 0.2, 0);
  mesh(slab(w - 0.9, d - 0.9, 0.06, r - 0.4), m(FELT, { top: FELT }), dish, 0, 0.22, 0);
  // 三條鐵鍊：左右與後面，前面空著不擋錢
  dish.updateMatrix();
  for (const [x, z] of [[-w / 2 + 0.16, 0], [w / 2 - 0.16, 0], [0, -d / 2 + 0.16]]) {
    const eye = mesh(new THREE.TorusGeometry(0.3, 0.1, 8, 16), m(GOLD), dish, x, 0.86, z); eye.rotation.y = z ? 0 : Math.PI / 2;
    cyl(0.24, 0.3, 0.2, IRON, dish, x, 0.62, z, 12);
    chain(K, g, V(0, -0.75, 0), V(x, 1.1, z).applyMatrix4(dish.matrix));
  }
  mesh(new THREE.TorusGeometry(0.36, 0.12, 8, 18), m(GOLD), g, 0, -0.42, 0); mesh(new THREE.SphereGeometry(0.34, 14, 10).scale(1, 0.7, 1), m(GOLD), g, 0, -0.86, 0);
  K.bake(g, []);
  const bed = new THREE.Group(); bed.position.y = 0.29; bed.rotation.x = -Math.PI / 2; dish.add(bed);
  return { g, bed };
}

/** set({ target: 面額, coins: [{ id, value }], wallet: 會用到的面額, tall })；spots 有 `coin:<id>` */
export function balancePlace({ K, P, g, F, theme, still, redraw, picture }) {
  const { m, mesh, slab, cyl, box, rbox } = K, { stone, stoneTop } = theme.teams.red, { people } = theme;
  const trim = m(stoneTop), brick = m(stone, { top: stoneTop, brick: true }), gold = m(GOLD), iron = m(IRON);
  const drum = (r0, r1, h, mat, x, y, z, seg = 24) => mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, g, x, y + h / 2, z);

  // ---------- 石板廣場與底座 ----------
  const { sand, moss } = theme.ground;
  mesh(slab(26, 16, 0.3, 2.4), m(sand, { top: sand, checker: { color: moss, size: 2 } }), g, 0, 0, 0.6);
  mesh(slab(12, 11, 0.4, 2), trim, g, 0, 0.3, -0.4); mesh(slab(6.4, 6.4, 0.4, 1.4), trim, g, 0, 0.7, -0.4);
drum(1.75, 2, 1.8, brick, 0, 1.1, -0.4, 8); drum(2.15, 2.15, 0.35, trim, 0, 1.1, -0.4, 8); drum(2, 1.85, 0.4, trim, 0, 2.8, -0.4, 8);
  // 底座四周的矮柱與鐵鍊，盤子沉下來也碰不到
  const posts = [[-4.6, 3.9], [4.6, 3.9], [4.6, -4.6], [-4.6, -4.6]];
  posts.forEach(([x, z], i) => {
    drum(0.3, 0.36, 0.8, iron, x, 0.7, z, 12); mesh(new THREE.SphereGeometry(0.3, 14, 10), gold, g, x, 1.66, z);
    const [x1, z1] = posts[(i + 1) % 4], sag = new THREE.CatmullRomCurve3([V(x, 1.3, z), V((x + x1) / 2, 0.95, (z + z1) / 2), V(x1, 1.3, z1)]);
    mesh(new THREE.TubeGeometry(sag, 20, 0.07, 6), iron, g);
  });

  // ---------- 鐵柱：由粗到細，一節一節的金圈 ----------
  mesh(new THREE.LatheGeometry([[0, 0], [1.5, 0], [1.42, 0.3], [0.86, 0.8], [0.62, 1.5], [0.56, 6.4], [0.8, 6.9], [0.8, 7.3], [0, 7.3]].map(([r, y]) => new THREE.Vector2(r, y)), 22), iron, g, 0, 3.2, -0.4);
  for (const [y, r] of [[4.5, 0.78], [7.9, 0.72], [9.8, 0.98]]) drum(r, r, 0.26, gold, 0, y, -0.4, 22);
  // 支點上面：金球和一面旗子
  drum(0.34, 0.6, 1.1, iron, 0, 10.9, -0.4, 14); mesh(new THREE.SphereGeometry(0.46, 18, 12), gold, g, 0, 12.3, -0.4); drum(0.07, 0.07, 2.4, iron, 0, 12.6, -0.4, 8); mesh(new THREE.IcosahedronGeometry(0.2, 1), gold, g, 0, 15.1, -0.4);
  const cloth = new THREE.Shape(); cloth.moveTo(0, 0); cloth.bezierCurveTo(0.8, 0.3, 1.6, -0.2, 2.6, 0.05); cloth.lineTo(2.5, -1.2); cloth.bezierCurveTo(1.4, -1.4, 0.9, -0.95, 0, -1.2);
  const flag = new THREE.Group(); flag.position.set(0, 14.9, -0.4); g.add(flag); mesh(new THREE.ExtrudeGeometry(cloth, { depth: 0.1, bevelEnabled: false, curveSegments: 8 }), m(RED), flag, 0.05, 0, 0);

  // ---------- 指針盤：指正中間就是一樣多 ----------
  const dial = new THREE.Group(); dial.position.set(0, 5.5, 0.55); dial.rotation.x = -0.28; g.add(dial);
  const half = (r, d, mat, z) => { const s = new THREE.Shape(); s.moveTo(-r, -0.42); s.lineTo(r, -0.42); s.lineTo(r, 0); s.absarc(0, 0, r, 0, Math.PI, false); s.closePath(); return mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 28 }), mat, dial, 0, 0, z); };
  half(1.72, 0.3, m(WOOD), 0); half(1.46, 0.08, m(CREAM, { top: CREAM, right: CREAM }), 0.34);
  for (let i = -3; i <= 3; i++) { const o = new THREE.Group(); o.rotation.z = -i * 17 * DEG; dial.add(o); box(i ? 0.07 : 0.2, i ? 0.2 : 0.36, 0.04, i ? IRON : LEAF, o, 0, i ? 1.26 : 1.18, 0.49); }
  const needle = new THREE.Group(); needle.position.set(0, 0, 0.56); dial.add(needle);
  const tip = new THREE.Shape(); tip.moveTo(-0.12, -0.2); tip.lineTo(0.12, -0.2); tip.lineTo(0.04, 1.08); tip.lineTo(-0.04, 1.08); tip.closePath();
  mesh(new THREE.ExtrudeGeometry(tip, { depth: 0.07, bevelEnabled: false }), m(RED, { top: RED, right: RED }), needle); cyl(0.21, 0.21, 0.16, GOLD, needle, 0, 0, 0.06, 18).rotation.x = Math.PI / 2;

  // ---------- 橫樑：中間厚、兩端薄的木頭，包鐵片、兩端金球 ----------
  const beam = new THREE.Group(), wood = new THREE.Group(); beam.position.copy(PIVOT); g.add(beam); beam.add(wood);
  const L = ARM.wide, bar = new THREE.Shape(); bar.moveTo(-L - 0.5, -0.24); bar.quadraticCurveTo(-L / 2, -0.4, 0, -0.62); bar.quadraticCurveTo(L / 2, -0.4, L + 0.5, -0.24); bar.lineTo(L + 0.5, 0.24); bar.quadraticCurveTo(L / 2, 0.46, 0, 0.78); bar.quadraticCurveTo(-L / 2, 0.46, -L - 0.5, 0.24); bar.closePath();
  mesh(new THREE.ExtrudeGeometry(bar, { depth: 0.66, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 14 }), m(WOOD), wood, 0, 0, -0.33);
  for (const s of [-1, 1]) {
    for (const [x, h] of [[1.5, 1.42], [3.9, 1.08]]) { rbox(0.42, h, 0.98, 0.08, IRON, wood, s * x, 0.04, 0); for (const y of [-0.3, 0.32]) mesh(new THREE.SphereGeometry(0.09, 8, 6), gold, wood, s * x, y, 0.5); }
    rbox(0.8, 0.8, 0.98, 0.12, IRON, wood, s * L, 0, 0); mesh(new THREE.SphereGeometry(0.42, 16, 12), gold, wood, s * (L + 0.78), 0, 0);
  }
  const boss = (r, d, mat, z) => { mesh(new THREE.CylinderGeometry(r, r, d, 26), mat, beam, 0, 0.06, z).rotation.x = Math.PI / 2; };
  boss(1.05, 0.24, gold, 0.5); boss(0.72, 0.2, m(RED), 0.66); boss(0.26, 0.2, gold, 0.8);
  K.bake(beam, [wood]); K.bake(wood, []); K.bake(needle, []);

  // ---------- 廣場上的東西 ----------
  const LAMPS = [V(-12, 6.3, -6), V(12, 6.3, -6)];
  for (const { x, z } of LAMPS) { cyl(0.4, 0.52, 0.4, IRON, g, x, 0.4, z, 14); cyl(0.1, 0.14, 6.4, IRON, g, x, 3.6, z, 10); mesh(new THREE.SphereGeometry(0.58, 18, 12), m("#ffe1a0", { top: "#fff3cf", right: "#ffd27a" }), g, x, 7.2, z); cyl(0.12, 0.44, 0.26, IRON, g, x, 7.8, z, 14); }
  // 兩盞路燈牽到柱子的三角旗
  const hues = [RED, GOLD, BLUE, CREAM, LEAF], tri = new THREE.Shape(); tri.moveTo(-0.42, 0); tri.lineTo(0.42, 0); tri.lineTo(0, -0.95); tri.closePath();
  const pennant = new THREE.ExtrudeGeometry(tri, { depth: 0.06, bevelEnabled: false }), knot = V(0, 9.6, -0.9);
  LAMPS.forEach((p, side) => {
    const line = new THREE.CatmullRomCurve3([p, p.clone().lerp(knot, 0.5).add(V(0, -1.5, 0)), knot]);
    mesh(new THREE.TubeGeometry(line, 30, 0.04, 5), iron, g).castShadow = false;
    for (let i = 1; i < 11; i++) { const q = line.getPointAt(i / 11), t = line.getTangentAt(i / 11), o = mesh(pennant, m(hues[(i + side * 2) % 5]), g, q.x, q.y, q.z); o.rotation.y = -Math.atan2(t.z, t.x); o.castShadow = false; }
  });
  benchAt(K, g, 15.4, 1.6, -0.6);
  // 石盆裡的小樹叢
  for (const [x, z] of [[-9.6, 7], [9.6, 7], [-7.4, -6.2], [7.4, -6.2]]) { drum(0.9, 0.66, 0.9, brick, x, 0.3, z, 16); drum(1, 1, 0.22, trim, x, 1.2, z, 16); mesh(new THREE.IcosahedronGeometry(0.95, 2).scale(1, 0.9, 1), m("#4c9a68"), g, x, 2, z); for (let i = 0; i < 4; i++) mesh(new THREE.SphereGeometry(0.15, 8, 6), m(i % 2 ? GOLD : RED), g, x + Math.cos(i * 1.9) * 0.66, 2.44 + Math.sin(i * 2.3) * 0.2, z + Math.sin(i * 1.9) * 0.62 + 0.2); }

  const FACE = -Math.PI / 2;
  F.person([12.3, 0.3, 5.4], FACE - 0.7, { coat: people.red, scarf: people.cream, skin: "#6a5138", cap: people.forest, pose: "up" });
  F.person([-12, 0.3, 5.6], FACE + 0.8, { coat: people.blue, scarf: people.yellow, skin: "#e2aa84", cap: people.red });
  F.person([-0.9, 0.3, 6.4], FACE + 0.3, { coat: people.yellow, scarf: people.red, skin: "#a66f4c", cap: people.night, size: 0.76 });
  F.sheep([1.5, 0.3, 6.8], FACE - 0.4, { size: 0.68 }); F.sheep([-9.4, 0, -9.6], 0.3); F.sheep([15.6, 0, -3.6], Math.PI + 0.6, { size: 0.9 }); F.sheep([8.6, 0, 11.4], FACE + 0.5);
  F.duck([-15.8, -0.85, 5.4], FACE + 0.4); F.duck([-15.2, -0.85, 8.2], FACE - 0.2, 0.72);

  // ---------- 會動的部分 ----------
  const mint = moneyMint({ P, picture, redraw }), flights = createFlights(still), pans = {};
  const shots = { setup: { f: [0, 7.4, 0], w: 31, h: 21, el: 19, az: -17, sway: 6 }, play: PLAY.wide };
  let form = "", state = null, sides = null, prize = null, waving = 0;
  /** 右盤的錢：id → { o, spot } */
  const coins = new Map();
  /** 橫樑與兩個盤子各是一根彈簧。angle 正的是右邊沉 */
  let goal = 0, angle = null, speed = 0;
  const swing = [{ a: 0, v: 0 }, { a: 0, v: 0 }];

  const tilt = () => balanceTilt(state.target, state.coins.reduce((sum, c) => sum + c.value, 0));
  const pose = () => {
    const arm = ARM[form], a = angle * DEG;
    beam.rotation.z = -a; needle.rotation.z = -Math.max(-52, Math.min(52, angle * 5.6)) * DEG;
    sides.forEach((p, i) => { const s = i ? arm : -arm; p.g.position.set(PIVOT.x + s * Math.cos(a), PIVOT.y - s * Math.sin(a), PIVOT.z); p.g.rotation.z = swing[i].a; });
  };
  /** 錢落在盤子上：往下一沉、左右晃一下 */
  const thud = (i, x) => { speed += i ? 9 : -9; swing[i].v += x >= 0 ? -0.34 : 0.34; };

  function build(next) {
    form = next; shots.play = PLAY[form];
    pans[form] ??= [0, 1].map(() => pan(K, theme, PAN[form]));
    for (const [k, two] of Object.entries(pans)) two.forEach((p) => { if (!p.g.parent) g.add(p.g); p.g.visible = k === form; });
    sides = pans[form]; wood.scale.x = ARM[form] / L;
  }

  function show(value, drop) {
    const { bed } = sides[0], [{ x, y, s }] = packMoney([value], ...PAN[form].area, PAN[form]);
    if (prize) { flights.stop(prize); prize.removeFromParent(); }
    prize = mint.take(value); bed.add(prize); prize.scale.setScalar(s); prize.position.set(x, y, drop ? 7 : 0);
    flights.to(prize, { x, y, s }, drop ? 380 : 0, { spin: value < 100 ? 1 : 0, done: () => drop && thud(0, 1) });
  }

  build("wide");
  return {
    moving: [beam, flag, needle, ...pans.wide.map((p) => p.g)], shots,
    set(next) {
      const before = state, want = next.tall ? "tall" : "wide", turned = !before || want !== form; state = next;
      if (before?.wallet !== next.wallet) mint.preload(next.wallet);
      if (turned) build(want);
      if (turned || before.target !== next.target) show(next.target, !turned);
      const { bed } = sides[1], { area } = PAN[form], spots = packMoney(next.coins.map((c) => c.value), ...area, PAN[form]), kept = new Set(next.coins.map((c) => c.id));
      for (const [id, c] of coins) if (!kept.has(id)) { coins.delete(id); flights.to(c.o, { x: c.spot.x, y: c.spot.y - 1.4, z: 3, s: 0.01 }, turned ? 0 : 190, { done: () => c.o.removeFromParent() }); }
      let landing = false;
      next.coins.forEach(({ id, value }, i) => {
        const spot = spots[i], old = coins.get(id);
        if (old) { if (turned) bed.add(old.o); if (turned || old.spot.x !== spot.x || old.spot.y !== spot.y || old.spot.s !== spot.s) flights.to(old.o, spot, turned ? 0 : 200); old.spot = spot; return; }
        const o = mint.take(value); coins.set(id, { o, spot }); bed.add(o);
        if (turned) { flights.to(o, spot, 0); return; }
        // 從題目框那邊拋上來，落下時盤子才往下沉
        landing = true; o.position.set(spot.x * 0.4, -area[1] / 2 - 2.6, 4.4); o.scale.setScalar(spot.s);
        flights.to(o, spot, 330, { lift: 2.4, spin: value < 100 ? 1 : 0, done: () => { goal = tilt(); thud(1, spot.x); } });
      });
      if (!landing) goal = tilt();
      if (angle === null || turned || still) { angle = goal = tilt(); speed = 0; }
      pose();
    },
    spots() {
      return [...coins].map(([id, { o, spot: { w, h, s } }]) => { o.updateWorldMatrix(true, false); const a = w / s / 2, b = (h / s / 2) * 0.86; return { key: `coin:${id}`, box: new THREE.Box3(V(-a, -b, 0), V(a, b, 0.2)).applyMatrix4(o.matrixWorld) }; });
    },
    cheer() { waving = 1; },
    tick(t, dt) {
      let busy = flights.tick(dt);
      if (waving > 0) { waving = Math.max(0, waving - dt / 2.2); flag.rotation.y = Math.sin(t * 10) * 0.7 * waving; busy = true; }
      if (still || angle === null) return busy;
      // 欠阻尼的彈簧：過頭一點再回來，兩三下就停
      speed += ((goal - angle) * 46 - speed * 5) * dt; angle += speed * dt;
      swing.forEach((p) => { p.v += (-p.a * 30 - p.v * 2.6) * dt; p.a += p.v * dt; });
      if (Math.abs(goal - angle) + Math.abs(speed) + swing.reduce((n, p) => n + (Math.abs(p.a) + Math.abs(p.v)) * 40, 0) > 0.03) busy = true;
      else if (angle !== goal) { angle = goal; speed = 0; swing.forEach((p) => { p.a = p.v = 0; }); busy = true; }
      if (busy) pose();
      return busy;
    },
    dispose() { mint.dispose(); },
  };
}
