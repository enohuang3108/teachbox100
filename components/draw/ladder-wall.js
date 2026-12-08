// 爬格子的石牆：石塊之間留出直的、橫的溝槽，每個人一顆石頭，從牆頂沿著溝槽滾到底。
// 誰走哪條路、走到幾成由呼叫端給（LadderBoard），這裡只演出來。
import * as THREE from "three";
import { PATH_COLORS } from "@/lib/ladder/colors";
import { buildLadder, trace } from "@/lib/ladder/game";

const MAX = 30, STONES = ["#c3bcd9", "#b5add0", "#d0cae2"];
const COLORS = PATH_COLORS.map((c) => new THREE.Color(c));
/** 溝槽那一塊的高度與離地；寬度跟著版面 */
export const WALL = { high: 8, foot: 1.2, face: 0.75, wide: 18 };
/** 太寬就整面等比縮小，不會撞到旁邊的扭蛋機 */
export const wallScale = (aspect) => Math.min(1, WALL.wide / (WALL.high * aspect));

/** 前緣削掉一圈的石塊，寫進 out（非索引三角形） */
function stone(out, x0, x1, y0, y1, z) {
  const c = Math.min(0.08, (x1 - x0) / 4, (y1 - y0) / 4), f = z - c;
  const quad = (a, b, d, e, n) => { for (const p of [a, b, d, a, d, e]) { out.p.push(...p); out.n.push(...n); } };
  const A = [x0, y0], B = [x1, y0], C = [x1, y1], D = [x0, y1], a = [x0 + c, y0 + c], b = [x1 - c, y0 + c], d = [x1 - c, y1 - c], e = [x0 + c, y1 - c], k = Math.SQRT1_2;
  quad([...a, z], [...b, z], [...d, z], [...e, z], [0, 0, 1]);
  for (const [p, q, s, t, nx, ny] of [[A, B, b, a, 0, -1], [B, C, d, b, 1, 0], [C, D, e, d, 0, 1], [D, A, a, e, -1, 0]]) {
    quad([...p, f], [...q, f], [...s, z], [...t, z], [nx * k, ny * k, k]);
    quad([...p, 0], [...q, 0], [...q, f], [...p, f], [nx, ny, 0]);
  }
}
const geometry = ({ p, n }) => new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
const random = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** 一顆不規則的石頭 */
function boulder() {
  const geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.94 + 0.1 * Math.sin(x * 5.1 + y * 7.7 + z * 3.3); p.setXYZ(i, x * k, y * k, z * k); }
  geo.computeVertexNormals(); return geo;
}

export function ladderWall(K, g) {
  const { m, mesh, C } = K, root = new THREE.Group(); g.add(root);
  const back = mesh(new THREE.BoxGeometry(1, 1, 1), m("#756d96", { top: "#9d95ba" }), root), foot = mesh(new THREE.BoxGeometry(1, 1, 1), m("#a79fc8", { top: "#d0cae2" }), root);
  const faces = STONES.map((c) => mesh(new THREE.BufferGeometry(), m(c), root));
  const tint = C.mat("#ffffff", { top: "#ffffff", right: "#cfc9dc", tint: 1 }), flat = C.mat("#ffffff", { top: "#ffffff", right: "#ffffff", tint: 1 });
  const rocks = C.inst(boulder(), tint, MAX, root, true), trail = C.inst(new THREE.BoxGeometry(1, 1, 1), flat, MAX * 64, root, true);
  rocks.frustumCulled = trail.frustumCulled = trail.castShadow = false;
  const mm = new THREE.Matrix4(), at = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), size = new THREE.Vector3(), color = new THREE.Color(), grey = new THREE.Color("#a59dc0");
  let runs = [], key = "", groove = 0.4, r = 0.3, Z = WALL.face, demo = { n: 0, ladder: null };

  function build(ladder, aspect) {
    const { high: H, foot: Y } = WALL, W = H * aspect, n = ladder.columns, rows = ladder.rows.length, rnd = random(97 + n * 31 + rows);
    const X = (c) => -W / 2 + ((c + 0.5) / n) * W, V = (h) => Y + H - (h / (rows + 1)) * H;
    groove = Math.min(0.55, (W / n) * 0.42, (H / (rows + 1)) * 0.6); r = Math.min(0.6, (W / n) * 0.42, Math.max(0.19, groove * 0.95));
    // 溝槽窄就挖淺一點，站在正中間才看得到兩側溝槽裡的顏色；牆面往前補，對齊版面的那一面不動
    Z = Math.min(WALL.face, groove * 1.5); root.scale.setScalar(wallScale(aspect)); root.position.z = (WALL.face - Z) * wallScale(aspect);
    back.scale.set(W + 1.2, H + 0.2, 0.9); back.position.set(0, Y + H / 2 - 0.1, -0.45);
    foot.scale.set(W + 2.2, Y, 3); foot.position.set(0, Y / 2, 0.35);
    const out = STONES.map(() => ({ p: [], n: [] }));
    for (let gap = -1; gap < n; gap++) {
      const x0 = gap < 0 ? -W / 2 - 0.6 : X(gap) + groove / 2, x1 = gap === n - 1 ? W / 2 + 0.6 : X(gap + 1) - groove / 2, cuts = ladder.rows.flatMap((row, i) => (row.includes(gap) ? [V(i + 1)] : []));
      let top = Y + H;
      for (const cut of [...cuts, Y - groove / 2]) {
        const low = cut + groove / 2, tall = top - low;
        // 一層一層砌，寬的地方左右錯開
        const layers = Math.max(1, Math.round(tall / 0.95));
        for (let i = 0; i < layers && tall > 0.02; i++) {
          const y1 = top - (tall * i) / layers, y0 = top - (tall * (i + 1)) / layers, parts = Math.max(1, Math.round((x1 - x0) / 1.5)), shift = parts > 1 ? (rnd() - 0.5) * 0.5 : 0;
          let x = x0;
          for (let k = 1; k <= parts; k++) { const end = k === parts ? x1 : x0 + ((x1 - x0) * k) / parts + shift; stone(out[Math.floor(rnd() * 3)], x, end, y0, y1, Z - rnd() * 0.06); x = end; }
        }
        top = cut - groove / 2;
      }
    }
    faces.forEach((o, i) => { o.geometry.dispose(); o.geometry = geometry(out[i]); });
    // 每條路線算好每一段花多久：直的往下掉越來越快，橫的用滾的
    runs = Array.from({ length: n }, (_, player) => {
      const points = trace(ladder, player).points.map(([c, h]) => [X(c), V(h)]); let v = 1.5, total = 0;
      const legs = points.slice(1).map((b, i) => {
        const a = points[i], long = Math.hypot(b[0] - a[0], b[1] - a[1]), fall = a[0] === b[0], acc = fall ? 11 : 0, v0 = fall ? v : Math.max(2.6, v * 0.55), v1 = Math.sqrt(v0 * v0 + 2 * acc * long), time = fall ? (v1 - v0) / acc : long / v0;
        v = fall ? v1 : 1.5; total += time; return { a, b, long, v0, acc, time, start: total - time };
      });
      return { legs, total };
    });
    let slot = 0; for (const run of runs) for (const leg of run.legs) leg.slot = slot++;
    trail.count = slot; rocks.count = n;
  }

  function place(progress, focus) {
    runs.forEach(({ legs, total }, player) => {
      const p = progress[player] ?? 0, t = Math.min(1, p / 0.93) * total, hue = COLORS[player % COLORS.length]; let x = legs[0].a[0], y = WALL.foot + WALL.high + r * 0.8, rolled = 0;
      legs.forEach((leg) => {
        const s = p > 0 ? Math.min(leg.long, Math.max(0, leg.v0 * (t - leg.start) + (leg.acc * Math.max(0, t - leg.start) ** 2) / 2)) : 0, k = s / leg.long, px = leg.a[0] + (leg.b[0] - leg.a[0]) * k, py = leg.a[1] + (leg.b[1] - leg.a[1]) * k;
        const w = groove * (player === focus ? 0.86 : 0.6); rolled += s;
        if (s > 0) { x = px; y = Math.max(WALL.foot + r, py); }
        size.set(s > 0 ? Math.abs(px - leg.a[0]) + w : 0, s > 0 ? Math.abs(py - leg.a[1]) + w : 0, 0.06);
        trail.setMatrixAt(leg.slot, mm.compose(at.set((px + leg.a[0]) / 2, (py + leg.a[1]) / 2, player === focus ? 0.09 : 0.03 + player * 0.001), q.identity(), size));
        trail.setColorAt(leg.slot, focus === null || player === focus ? hue : color.copy(hue).lerp(grey, 0.45));
      });
      // 到底彈一下才停
      if (p > 0.93 && p < 1) y += Math.sin(((p - 0.93) / 0.07) * Math.PI) * r * 0.9;
      q.setFromEuler(e.set(rolled / r, player * 1.7, -(x - legs[0].a[0]) / r)); size.setScalar(r * (player === focus ? 1.15 : 1));
      rocks.setMatrixAt(player, mm.compose(at.set(x, y, Math.max(r + 0.08, Z - r * 0.35)), q, size)); rocks.setColorAt(player, hue);
    });
    for (const im of [rocks, trail]) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  }

  return {
    moving: [root],
    /** 遊戲中：格子、每個人走到幾成（0–1）、正在看誰 */
    show(ladder, aspect, progress, focus) {
      const next = `${aspect.toFixed(3)}|${ladder.columns}|${ladder.rows.map((row) => row.join()).join(";")}`;
      if (next !== key) { key = next; build(ladder, aspect); }
      place(progress, focus);
    },
    /** 還沒開始：幾個人就幾條溝槽；t 給了就一顆一顆示範 */
    demo(people, t = 0) {
      const n = Math.max(2, Math.min(MAX, people)); if (n !== demo.n) demo = { n, ladder: buildLadder(n, random(41 + n)) };
      const gap = Math.min(0.7, 5 / n), loop = t % (gap * n + 5);
      this.show(demo.ladder, 1.25, Array.from({ length: n }, (_, i) => Math.min(1, Math.max(0, (loop - 0.8 - i * gap) / 2.6))), null);
    },
  };
}
