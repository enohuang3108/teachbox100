// 爬格子的河道與石頭：格子怎麼變成彎曲的河道、石頭怎麼順著滾、怎麼互相碰撞。不碰畫面，山壁（components/draw/ladder-wall.js）照這裡演。
// 終點由格子決定：石頭會撞開、會翻過去，但永遠走在自己的河道裡。
import { trace, type Ladder } from "./game";

/** 一條河道：等距取樣的點（x 往右、y 往上），從山頂到底 */
export type Route = { points: [number, number][]; length: number };
export type Valley = { routes: Route[]; groove: number; radius: number };

const hash = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** 每條河道取樣的間隔 */
export const STEP = 0.05;

/** 切角三次，折線變成圓滑的彎 */
function round(points: [number, number][]) {
  for (let pass = 0; pass < 3; pass++) {
    const out: [number, number][] = [points[0]];
    for (let i = 0; i < points.length - 1; i++) {
      const [[ax, ay], [bx, by]] = [points[i], points[i + 1]];
      out.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    out.push(points[points.length - 1]);
    points = out;
  }
  return points;
}

function resample(points: [number, number][]): Route {
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  const length = lengths.reduce((a, b) => a + b, 0);
  const n = Math.max(2, Math.round(length / STEP));
  const out: [number, number][] = [];
  let i = 0;
  let passed = 0;
  for (let k = 0; k <= n; k++) {
    const s = (length * k) / n;
    while (i < lengths.length - 1 && passed + lengths[i] < s) passed += lengths[i++];
    const t = lengths[i] ? Math.min(1, (s - passed) / lengths[i]) : 0;
    out.push([points[i][0] + (points[i + 1][0] - points[i][0]) * t, points[i][1] + (points[i + 1][1] - points[i][1]) * t]);
  }
  return { points: out, length };
}

/**
 * 把格子變成河道：直線蜿蜒往下，橫槓是兩條河交錯，左右兩邊的石頭都往下走。
 * 頭尾對齊版面上的名字與結果。foot 是山腳的高度。
 */
export function carve(ladder: Ladder, width: number, height: number, foot: number): Valley {
  const { columns, rows } = ladder;
  const gapX = width / columns;
  const gapY = height / (rows.length + 1);
  const groove = Math.min(0.62, gapX * 0.42, gapY * 0.66);
  const radius = Math.min(0.5, gapX * 0.36, Math.max(0.17, groove * 0.72));
  const seed = rows.reduce((sum, row, r) => row.reduce((s, gap) => (s * 31 + gap * 7 + r) % 9973, sum), columns);
  const swing = Math.max(0, gapX - groove) * 0.2;
  const columnX = (c: number, h: number) => {
    const k = h / (rows.length + 1);
    const calm = Math.min(1, Math.min(k, 1 - k) * 7);
    const wave = Math.sin(k * (9 + 5 * hash(c, seed)) + 6.28 * hash(seed, c)) * 0.65 + Math.sin(k * (19 + 8 * hash(c + 9, seed)) + c) * 0.35;
    return -width / 2 + (c + 0.5) * gapX + swing * calm * wave;
  };
  // 橫槓不排在一直線上，高低錯開一點；錯開與落差加起來不到半列，上下兩條不會碰在一起
  const rowAt = (r: number, gap: number) => r + 1 + (hash(r + seed, gap) - 0.5) * 0.4;
  const y = (h: number) => foot + height - h * gapY;
  const routes = Array.from({ length: columns }, (_, player) => {
    const { points } = trace(ladder, player);
    const out: [number, number][] = [[columnX(player, 0), y(0)]];
    const down = (c: number, from: number, to: number) => {
      const n = Math.max(1, Math.round((to - from) / 0.5));
      for (let i = 1; i <= n; i++) {
        const h = from + ((to - from) * i) / n;
        out.push([columnX(c, h), y(h)]);
      }
    };
    let h = 0;
    for (let i = 1; i < points.length - 1; i += 2) {
      const [from, row] = points[i];
      const to = points[i + 1][0];
      const middle = rowAt(row - 1, Math.min(from, to));
      down(from, h, middle - 0.25);
      h = middle + 0.25;
      out.push([columnX(to, h), y(h)]);
    }
    down(points[points.length - 1][0], h, rows.length + 1);
    return resample(round(out));
  });
  return { routes, groove, radius };
}

/** s 走了多遠，u 偏離河道中間多少，z 離開水面多高；stuck 是被頂住幾秒；done 是到底停住了 */
export type Stone = { s: number; u: number; z: number; vs: number; vu: number; vz: number; age: number; stuck: number; moving: boolean; done: boolean };

/** 走到 s 的位置與方向 */
export function along({ points, length }: Route, s: number) {
  const f = Math.max(0, Math.min(1, s / length)) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(f));
  const [a, b] = [points[i], points[i + 1]];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { x: a[0] + (b[0] - a[0]) * (f - i), y: a[1] + (b[1] - a[1]) * (f - i), tx: (b[0] - a[0]) / long, ty: (b[1] - a[1]) / long };
}

const TICK = 1 / 120;
const GRAVITY = 16;
/** 一顆石頭大約滾幾秒到底 */
const TRIP = 2.8;
/** 滾了這麼久還沒到底就不再被撞，保證每顆都會結束 */
const PATIENCE = 6;

export function createStones(valley: Valley) {
  const { routes, groove, radius: r } = valley;
  const stones: Stone[] = routes.map(() => ({ s: 0, u: 0, z: 0, vs: 0, vu: 0, vz: 0, age: 0, stuck: 0, moving: false, done: false }));
  const room = Math.max(0.02, groove * 0.28);
  let spare = 0;

  function tick() {
    const active: { k: number; stone: Stone; x: number; y: number; tx: number; ty: number }[] = [];
    stones.forEach((stone, k) => {
      if (!stone.moving) return;
      const route = routes[k];
      const here = along(route, stone.s);
      const ahead = along(route, stone.s + 0.12);
      const pace = (route.length / TRIP) * (0.94 + 0.12 * hash(k, 3));
      // 水往下帶：陡的地方快、平的地方慢，被撞停了也會再被推走
      stone.vs += (pace * (0.55 + 0.75 * Math.max(0, -here.ty)) - stone.vs) * 3.2 * TICK;
      // 過彎被甩到外側
      const bend = (here.tx * ahead.ty - here.ty * ahead.tx) / 0.12;
      stone.vu += (-60 * stone.u - 9 * stone.vu - bend * stone.vs * stone.vs) * TICK;
      stone.vz -= GRAVITY * TICK;
      stone.s = Math.max(0, stone.s + stone.vs * TICK);
      stone.u += stone.vu * TICK;
      stone.z += stone.vz * TICK;
      if (Math.abs(stone.u) > room) {
        stone.u = Math.sign(stone.u) * room;
        stone.vu *= -0.35;
      }
      if (stone.z < 0) {
        stone.z = 0;
        stone.vz = stone.vz < -0.6 ? -stone.vz * 0.35 : 0;
      }
      stone.age += TICK;
      if (stone.s >= route.length) {
        Object.assign(stone, { s: route.length, u: 0, z: 0, vs: 0, vu: 0, vz: 0, moving: false, done: true });
        return;
      }
      if (stone.age < PATIENCE) {
        const at = along(route, stone.s);
        active.push({ k, stone, tx: at.tx, ty: at.ty, x: at.x - at.ty * stone.u, y: at.y + at.tx * stone.u });
      }
    });
    for (let i = 0; i < active.length; i++)
      for (let j = i + 1; j < active.length; j++) {
        const [a, b] = [active[i], active[j]];
        let [nx, ny, nz] = [b.x - a.x, b.y - a.y, b.stone.z - a.stone.z];
        const apart = Math.hypot(nx, ny, nz);
        if (apart >= r * 2) continue;
        const long = apart || 1;
        [nx, ny, nz] = [nx / long, ny / long, nz / long];
        // 世界方向拆回各自河道的前後、左右
        const split = (p: typeof a) => [nx * p.tx + ny * p.ty, -nx * p.ty + ny * p.tx, nz] as const;
        const [an, bn] = [split(a), split(b)];
        const speed = (p: typeof a, n: readonly [number, number, number]) => p.stone.vs * n[0] + p.stone.vu * n[1] + p.stone.vz * n[2];
        const closing = speed(a, an) - speed(b, bn);
        const push = (p: typeof a, n: readonly [number, number, number], sign: number) => {
          const gap = ((r * 2 - apart) / 2) * sign;
          p.stone.s = Math.max(0, p.stone.s + gap * n[0]);
          p.stone.u += gap * n[1];
          p.stone.z = Math.max(0, p.stone.z + gap * n[2]);
          if (closing <= 0) return;
          const hit = closing * 0.75 * sign;
          p.stone.vs += hit * n[0];
          p.stone.vu += hit * n[1];
          p.stone.vz += hit * n[2];
        };
        push(a, an, -1);
        push(b, bn, 1);
        // 對向頂住了：先撐不住的那顆從對方上面彈過去
        for (const p of [a, b]) {
          if (p.stone.z > 0.01 || p.stone.vs > (routes[p.k].length / TRIP) * 0.45) continue;
          p.stone.stuck += TICK;
          if (p.stone.stuck < 0.06 + 0.14 * hash(p.k, 5)) continue;
          p.stone.stuck = 0;
          p.stone.vz = Math.sqrt(2 * GRAVITY * r * 2.5);
          p.stone.vs = routes[p.k].length / TRIP;
          break;
        }
      }
  }

  return {
    stones,
    release(player: number) {
      const stone = stones[player];
      if (stone && !stone.done) stone.moving = true;
    },
    finish(player: number) {
      const stone = stones[player];
      if (stone) Object.assign(stone, { s: routes[player].length, u: 0, z: 0, moving: false, done: true });
    },
    /** 回傳這次到底的人 */
    advance(seconds: number): number[] {
      const before = stones.map((s) => s.done);
      for (spare += seconds; spare >= TICK; spare -= TICK) tick();
      return stones.flatMap((s, i) => (s.done && !before[i] ? [i] : []));
    },
  };
}
