// 首頁的整塊地景：五層梯田朝鏡頭一階階往下，開場那一角是最上層；五層一直都在。
// 一條主線軌道之字形開過每一層，到邊緣走高架斜坡下到下一層；火車開到哪由捲動決定。
// 座標是 land 這個群組的：格 × CELL，y = 0 是城堡那一層的草地。城堡戰的場地固定在世界原點。
import * as THREE from "three";
import { CELL, bridge, stream, terraces } from "./valley";
import { clamp, outBack, smooth, toyTrain, tunnel } from "./models";

const V3 = THREE.Vector3, V2 = THREE.Vector2;
/** 城堡那一層的草地在世界座標的高度：城堡戰的兩座高台因此高出草地一截 */
export const LAND_Y = -1.5;
/** 整塊地景縮到跟城堡戰、大富翁、扭蛋機同一個比例：一格 3.5，剛好是大富翁的一格 */
export const LAND_SCALE = .7;
/** 城堡戰的正中央（世界原點）在哪一格：兩座城堡的中點。用整格，草地的格線才對得齊 */
const FIELD = [1, 1];
export const LAND_AT = new V3(-FIELD[0] * CELL * LAND_SCALE, LAND_Y, -FIELD[1] * CELL * LAND_SCALE);
/** 兩座城堡離中點幾格、高台多高（land 的單位，頂面剛好是世界的 y = 0） */
const KEEP = 4, MOUND = -LAND_Y / LAND_SCALE;
/** 給城堡戰的版面：城堡中心在哪、砲台擺哪、碎塊掉在多高的地面上 */
export const FIELD_PLAN = {
  islandX: KEEP * CELL * LAND_SCALE,
  bare: {
    cannon: [1.1 * CELL * LAND_SCALE, 2.75 * CELL * LAND_SCALE, LAND_Y], ammo: [-4.4, -.6],
    ground: ({ x, z }) => (Math.abs(x) > 28 || z < -16 || z > 20 ? null : Math.abs(Math.abs(x) - KEEP * CELL * LAND_SCALE) < 7 && Math.abs(z) < 7 ? 0 : LAND_Y),
  },
};
/** 每一層比上一層低多少（land 的單位） */
export const DROP = 13;
/** 開場那一角的中心（格），河在它的 -2.5 格，對齊城堡之間的河道 */
const HERO = [2.5, -9];
export const HERO_AT = new V3(HERO[0] * CELL, DROP, HERO[1] * CELL);
/** land 座標換成世界座標 */
export const toWorld = (v) => v.multiplyScalar(LAND_SCALE).add(LAND_AT);
/** 開場下游四層的範圍（格）：西、東、北、南。前兩層跟開場那一角差不多大，景物才一樣密 */
const TIERS = [[-6.5, 9.2, -4, 7], [-6.5, 10.7, 7, 17.5], [-6, 11, 17.5, 29.5], [-6, 9.5, 29.5, 39.5]];
/** 大富翁與抽籤的矮台中心（格） */
const BOARD = [4.8, 22.2], GACHA = [4.7, 33.4];
/** 四個站區的中心（世界座標），順序同 ISLANDS */
export const ZONES = [
  new V3(0, 0, 0),
  toWorld(new V3(0, -DROP, 12 * CELL)),
  toWorld(new V3(BOARD[0] * CELL, -2 * DROP, BOARD[1] * CELL)),
  toWorld(new V3(GACHA[0] * CELL, -3 * DROP, GACHA[1] * CELL)),
];
const RAIL_TOP = .5, TRAIN = 5.6, GAP = 1.02 * TRAIN;

// 直軌與四分之一圓都從格邊中點進出，單位是格
const S = (x, z, a, b) => new THREE.LineCurve(new V2(x, z), new V2(a, b));
const B = (x, z, from, to) => new THREE.ArcCurve(x, z, 1.5, from * Math.PI / 2, to * Math.PI / 2, to < from);
const [hx, hz] = HERO;
const PIECES = [
  // 開場：山洞出來、過木橋、繞過城堡前，在畫面右緣轉向鏡頭
  S(hx - 5.5, hz - 3, hx - 5.5, hz + 1), B(hx - 4, hz + 1, 2, 1), S(hx - 4, hz + 2.5, hx, hz + 2.5), B(hx, hz + 1, 1, 0), B(hx + 3, hz + 1, 2, 3), S(hx + 3, hz - .5, 7, -9.5),
  // 高架貼著崖壁往西下到城堡那一層，從藍城堡背後轉出來，直直穿過兩座城堡中間，再往西離開
  B(7, -8, 3, 4), S(8.5, -8, 8.5, -4), B(7, -4, 0, 1), S(7, -2.5, 4, -2.5), B(4, -1, 3, 2), S(2.5, -1, 2.5, 4), B(1, 4, 0, 1), S(1, 5.5, -4, 5.5),
  // 西邊的高架下到鋪軌那一層：繞過樹石、鑽山洞，這一段軌道是火車開到才鋪的
  B(-4, 7, 3, 2), S(-5.5, 7, -5.5, 13.5), B(-4, 13.5, 2, 0), S(-2.5, 13.5, -2.5, 11.5), B(-1, 11.5, 2, 3), S(-1, 10, 4, 10), B(4, 11.5, 3, 4), S(5.5, 11.5, 5.5, 13), B(7, 13, 2, 1), S(7, 14.5, 8, 14.5),
  // 東邊的高架沿著棋盤下到大富翁那一層，從棋盤前面往西開
  B(8, 16, 3, 4), S(9.5, 16, 9.5, 26), B(8, 26, 0, 1), S(8, 27.5, -3, 27.5),
  // 西邊的高架下到最下層，往東開到扭蛋機前的終點
  B(-3, 29, 3, 2), S(-4.5, 29, -4.5, 36), B(-3, 36, 2, 1), S(-3, 37.5, 6, 37.5),
];
/** 下坡：從哪一格開始降、降到哪一格（都在軌道上） */
const SLOPES = [[[8.5, -4.2], [2.5, 0]], [[-5.5, 7], [-4, 15]], [[9.5, 17.5], [8, 27.5]], [[-4.5, 29.5], [-3, 37.5]]];
/** 火車從兩座城堡中間穿過去的那一段 */
export const PASS = [[2.5, -.5], [2.5, 2.5]];
/** 火車開到才鋪的那一段，頭尾是軌道上的格座標 */
const LAID = [[-4, 15], [8, 14.5]];
/** 軌道過河的木橋：在第幾格（南北向）、第幾層 */
const BRIDGES = [[5.5, 0], [10, 1], [27.5, 2], [37.5, 3]];

/** 車頭離下坡還有多遠時，鏡頭開始往下一層走（land 的單位） */
export const LEAD = 3 * CELL;

/** tiers：五層各一組（0 是開場）；ramps：四座高架各一組 */
function mainline(K, tiers, ramps) {
  const { box, cyl } = K;
  const route = new THREE.CurvePath();
  for (const piece of PIECES) route.add(piece);
  const length = route.getLength() * CELL;
  const N = 2400, samples = Array.from({ length: N }, (_, i) => route.getPoint(i / (N - 1)));
  /** 離這一格最近的里程 */
  const near = (x, z) => {
    let best = 0, gap = Infinity;
    samples.forEach((p, i) => { const g = (p.x - x) ** 2 + (p.y - z) ** 2; if (g < gap) { gap = g; best = i; } });
    return best / (N - 1) * length;
  };
  const slopes = SLOPES.map(([a, b]) => [near(...a), near(...b)]);
  /** 里程 d 的軌面高度與坡度（弧度，下坡為負） */
  const height = (d) => {
    let y = DROP, pitch = 0;
    for (const [a, b] of slopes) {
      const k = clamp((d - a) / (b - a));
      y -= DROP * smooth(k);
      if (k > 0 && k < 1) pitch = -Math.atan(DROP * 6 * k * (1 - k) / (b - a));
    }
    return { y, pitch };
  };
  const at = (d) => {
    const t = clamp(d / length), p = route.getPoint(t), q = route.getTangent(t), h = height(clamp(d, 0, length));
    return { x: p.x * CELL, y: h.y, z: p.y * CELL, turn: -Math.atan2(q.y, q.x), pitch: h.pitch };
  };
  // 每 CELL 一節：三根枕木、兩條軌。固定的併成一組，要鋪的一節一組
  const from = near(...LAID[0]), to = near(...LAID[1]), laid = [];
  for (let d = 0; d < length - .01; d += CELL) {
    const end = Math.min(length, d + CELL), mid = at((d + end) / 2), dynamic = d >= from && d < to;
    const tier = slopes.filter(([a]) => (d + end) / 2 > a).length, floor = DROP - DROP * tier, high = mid.y - floor > .4;
    const fixed = high ? ramps[tier - 1] : tiers[tier];
    let g = fixed, ox = 0, oy = 0, oz = 0;
    if (dynamic) { g = new THREE.Group(); g.position.set(mid.x, mid.y, mid.z); tiers[tier].add(g); ox = mid.x; oy = mid.y; oz = mid.z; laid.push(g); }
    for (let i = 0; i < 3; i++) {
      const p = at(d + (i + .5) / 3 * (end - d));
      box(.56, .22, 4.35, "#a8744c", g, p.x - ox, p.y + .11 - oy, p.z - oz).rotation.set(0, p.turn, p.pitch);
    }
    for (const side of [-1, 1]) {
      const rail = (u) => { const p = at(d + u * (end - d)); return new V3(p.x - Math.sin(p.turn) * side * .3 * TRAIN, p.y, p.z - Math.cos(p.turn) * side * .3 * TRAIN); };
      let a = rail(0);
      for (let i = 1; i <= 4; i++) {
        const b = rail(i / 4), run = Math.hypot(b.x - a.x, b.z - a.z);
        box(a.distanceTo(b) + .02, .28, .34, "#3b4560", g, (a.x + b.x) / 2 - ox, (a.y + b.y) / 2 + RAIL_TOP - .14 - oy, (a.z + b.z) / 2 - oz)
          .rotation.set(0, -Math.atan2(b.z - a.z, b.x - a.x), Math.atan2(b.y - a.y, run));
        a = b;
      }
    }
    // 高架：橋面跟著坡度斜下去，兩根橋柱落到下一層的草地
    if (high) {
      const deck = box(CELL + .1, .36, 4.9, "#c58a5f", fixed, mid.x, mid.y - .2, mid.z);
      deck.rotation.set(0, mid.turn, mid.pitch);
      const side = box(CELL + .1, .5, 5.3, "#935d40", fixed, mid.x, mid.y - .6, mid.z);
      side.rotation.set(0, mid.turn, mid.pitch);
      if (Math.round(d / CELL) % 2 === 0 && mid.y - floor > 1.6) for (const s of [-1, 1])
        cyl(.34, .42, mid.y - floor - .5, "#935d40", fixed, mid.x - Math.sin(mid.turn) * s * 1.9, (mid.y + floor) / 2 - .25, mid.z - Math.cos(mid.turn) * s * 1.9, 8);
    }
  }
  // 終點的止衝擋
  const stop = at(length), y = stop.y, sx = stop.x + 1.2, fixed = tiers.at(-1);
  box(.5, 1.5, 4.6, "#e2583a", fixed, sx, y + .75, stop.z); box(.52, .5, 4.62, "#fff3dc", fixed, sx, y + 1, stop.z);
  for (const s of [-1, 1]) box(.5, .9, .5, "#3b4560", fixed, sx, y + .45, stop.z + s * 1.7);
  return { length, at, near, slopes, laid, from };
}

/** 鋪軌那一層：紫色山洞、車站、擋在路線上的樹石（鋪到就清掉） */
function railZone(K, tier, line) {
  const { box, pine, rock, C } = K, g = new THREE.Group(); g.position.y = -DROP; tier.add(g);
  const hole = tunnel(K, g); hole.scale.setScalar(TRAIN); hole.position.set(2.5 * CELL, 0, 10 * CELL);
  // 車站：站房、月台、旗子
  const st = new THREE.Group(); st.position.set(8.1 * CELL, 0, 12.6 * CELL); st.scale.setScalar(5.6); g.add(st);
  box(2.6, .2, .8, "#cdc6dd", st, 0, .1, 0); box(1.7, .8, .6, "#f5dcb0", st, 0, .6, -.06);
  for (const s of [-1, 1]) box(2, .1, .52, "#3f6fc4", st, 0, 1.16, s * .2 - .06).rotation.x = s * .5;
  box(.28, .46, .04, "#4a3028", st, -.4, .43, .26); for (const x of [.1, .52]) box(.28, .24, .04, "#7fc4e8", st, x, .66, .26);
  box(.06, 1.4, .06, "#3b4560", st, 1.1, .9, .2); const flag = box(.46, .28, .04, "#f2c14e", st, 1.34, 1.44, .2);
  const blocks = [1, 3, 5, 13, 15, 17].filter((i) => i < line.laid.length).map((i, k) => {
    const p = line.laid[i].position, o = k % 2 ? rock(g, p.x, p.z, 2.2) : pine(g, p.x, p.z, 2);
    return { i, o, s: o.scale.clone(), gone: false, k: 1 };
  });
  K.bake(g, [...blocks.map((b) => b.o), flag]);
  for (const r of line.laid) K.bake(r, []);
  const rest = line.laid.map((r) => r.position.y);
  let shown = 0;
  const w = new V3();
  return {
    g,
    /** 匯出給自己的引擎用（scripts/launcher/export-home.mjs）：擋路的樹石、車站旗子 */
    blocks, flag,
    tick(t, dt, head) {
      // 車頭前面先鋪好兩節多
      const want = (head + 2.4 * CELL - line.from) / CELL;
      shown += (want - shown) * (1 - Math.exp(-dt * 14));
      line.laid.forEach((r, i) => { const k = clamp(shown - i + .02); r.visible = k > .02; r.position.y = rest[i] + (1 - outBack(k)) * 5; r.scale.setScalar(.4 + .6 * k); });
      for (const b of blocks) {
        const gone = shown > b.i - .4;
        if (gone && !b.gone) { b.o.getWorldPosition(w); for (let i = 0; i < 7; i++) C.puff(w.x, w.y + 1.5, w.z, { size: .5 + Math.random() * .5, life: .6, vy: 2.4, jitter: 9, color: i % 2 ? "#fff6e0" : "#dcd5ee" }); }
        b.gone = gone; b.k += ((gone ? 0 : 1) - b.k) * (1 - Math.exp(-dt * 12)); b.o.visible = b.k > .02; b.o.scale.copy(b.s).multiplyScalar(b.k);
      }
      flag.rotation.y = Math.sin(t * 3) * .3;
    },
  };
}

/**
 * @param hero 開場那一角（plinth 的 root）
 * @returns land：整塊地景與主線；train(t, dt, head)：把火車擺到里程 head；rail：鋪軌那一層
 */
export function buildWorld(K, hero, reduced) {
  const { mesh, slab, m, C } = K, land = new THREE.Group(), earth = m("#a66a4a");
  land.position.copy(LAND_AT); land.scale.setScalar(LAND_SCALE);
  const pivots = [HERO_AT.clone(), ...TIERS.map(([w, e, n, s], i) => new V3((w + e) / 2 * CELL, -i * DROP, (n + s) / 2 * CELL))];
  const group = () => { const g = new THREE.Group(); land.add(g); return g; };
  const tiers = pivots.map(group), ramps = SLOPES.map(group);
  hero.position.copy(HERO_AT); tiers[0].add(hero);
  const base = (g, w, e, n, s, top, h) => mesh(slab((e - w) * CELL, (s - n) * CELL, h, 3.5), earth, g, (w + e) / 2 * CELL, top - 1.8 - h, (n + s) / 2 * CELL);
  base(tiers[0], hx - 7, hx + 7, hz - 5, hz + 5, DROP, DROP + 3);
  // 下游四層：每層一片地基、河的兩岸各一塊草地，河流到這一層的前緣落下去
  const rivers = TIERS.map(([w, e, n, s], i) => {
    const top = -i * DROP, root = tiers[i + 1], terrace = terraces(K, root, LAND_SCALE), g = new THREE.Group();
    g.position.y = top; root.add(g);
    base(root, w, e, n, s, top, i === TIERS.length - 1 ? 8.2 : DROP + 3);
    terrace(w, n, -.5 - w, s - n, top - 1.8, top, 3.5);
    terrace(.5, n, e - .5, s - n, top - 1.8, top, 3.5);
    return stream(K, g, { x: 0, north: n * CELL, south: s * CELL, fall: i === TIERS.length - 1 ? 10 : DROP + 1.25 });
  });
  // 兩座城堡的高台：城堡一開始就在，高台也要一起蓋好
  const mound = terraces(K, tiers[1], LAND_SCALE);
  for (const x of [FIELD[0] - KEEP, FIELD[0] + KEEP]) mound(x - 2, FIELD[1] - 2, 4, 4, 0, MOUND, 3);
  for (const [z, tier] of BRIDGES) { const g = new THREE.Group(); g.position.y = -tier * DROP; tiers[tier + 1].add(g); bridge(K, g, 0, z * CELL); }

  const line = mainline(K, tiers, ramps), cars = toyTrain(K, land);
  cars.forEach((car) => { car.scale.setScalar(TRAIN); car.traverse((o) => { if (o.isMesh) o.castShadow = true; }); });
  const rail = railZone(K, tiers[2], line);
  tiers.forEach((g, j) => K.bake(g, [hero, rail.g, ...line.laid, ...(j ? [rivers[j - 1].glints] : [])]));
  for (const r of ramps) K.bake(r, []);
  for (const car of cars) K.bake(car, []);
  let last = null, steam = 0, toot = 0;
  const w = new V3();
  return {
    land, line, cars, rail,
    /** 匯出給自己的引擎用：軌面高、火車縮放、車廂間距 */
    consts: { RAIL_TOP, TRAIN, GAP, CELL, from: line.from },
    rivers,
    /** 五層的中心（世界座標），0 是開場 */
    centers: pivots.map((p) => toWorld(p.clone())),
    /** 里程 d 的軌道位置（世界座標） */
    point: (d, out = new V3()) => { const p = line.at(d); return toWorld(out.set(p.x, p.y, p.z)); },
    toot() { toot = 1; },
    flow(t) { if (!reduced) for (const r of rivers) r.flow(t); },
    train(t, dt, head) {
      const speed = last === null ? 0 : Math.abs(head - last) / dt; last = head;
      toot = Math.max(0, toot - dt * 1.4);
      cars.forEach((car, i) => {
        const d = head - i * GAP, p = line.at(d);
        car.visible = d >= 0;
        // 鳴笛：三節車廂依序跳一下
        const hop = Math.max(0, Math.sin((toot * 1.6 - i * .2) * Math.PI)) * (toot > 0 ? 1.1 : 0);
        car.position.set(p.x, p.y + RAIL_TOP - .14 * TRAIN + hop + (speed > 2 ? Math.abs(Math.sin(t * 18 + i * 2)) * .1 : 0), p.z);
        car.rotation.set(0, p.turn, p.pitch);
      });
      if (reduced) return;
      // 煙：停著慢慢冒，跑起來、鳴笛時冒得又多又大
      steam += dt * (1 + Math.min(8, speed * .12) + toot * 14);
      if (steam > .5 && cars[0].visible) {
        steam = 0; cars[0].localToWorld(w.set(.29, 1.3, 0));
        const big = speed > 6 || toot > 0;
        C.puff(w.x, w.y, w.z, { size: big ? 1 : .6, life: big ? 1.3 : 1.6, vy: 3.2, jitter: .8, color: "#ffffff" });
      }
    },
  };
}
