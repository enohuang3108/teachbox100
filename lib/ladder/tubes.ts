// 爬格子的管道與彈珠：格子怎麼變成彎曲的管道、彈珠怎麼在裡面滾、怎麼互相碰撞。不碰畫面，模型（components/draw/ladder-tubes.js）照這裡演。
// 終點由格子決定：彈珠在交會口會互相撞開，但永遠走在自己的路線上。
import { trace, type Ladder } from "./game";

type Point = [number, number];
/** 一條路線：等距取樣的中線（x 往右、y 往上），從發射口到底。feed 是走到自己名字上方、開始往下掉的地方 */
export type Route = { points: Point[]; length: number; feed: number };
/** width、height 是管道的大小，跟著人數與層數變；管子與彈珠的尺寸固定 */
export type Run = { routes: Route[]; width: number; height: number; magazine: Magazine };
/** 排隊的管子：從上面的入口到發射的位置。gate 是第二顆停在離發射位置多遠，再近就擋到往上彈的那顆 */
export type Magazine = Route & { gate: number };
/** 管子與彈珠的半徑 */
export const TUBE = 0.38;
export const BALL = 0.32;
/** 兩條直管的距離、一層的高度、彎頭的半徑 */
const GAP = 2;
const PITCH = 1.65;
const TURN = 0.62;
/** 發射器在管道左邊：中心離管道左緣 x、彈珠等發射的高度 y（從管道底部算） */
export const LAUNCHER = { x: 1.1, y: 3.3 };
/** 排隊的管子在發射管左邊多遠 */
export const MAGAZINE = 1.15;

const hash = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** 中線取樣的間隔 */
const STEP = 0.08;
const measure = (points: Point[]) => points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));

function resample(points: Point[]) {
  const lengths = measure(points);
  const length = lengths.reduce((a, b) => a + b, 0);
  const n = Math.max(2, Math.round(length / STEP));
  const out: Point[] = [];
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

/** 彎頭：以 (cx, cy) 為圓心、從角度 from 轉到 to */
const elbow = (cx: number, cy: number, r: number, from: number, to: number): Point[] =>
  Array.from({ length: 13 }, (_, i) => {
    const a = from + ((to - from) * i) / 12;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });

/** 從一條直管換到旁邊那條：圓弧、斜的直管、圓弧，頭尾都垂直往下。兩個彎頭半徑一樣 */
function shift([x, y]: Point, dx: number, drop: number, r: number): Point[] {
  const wide = Math.abs(dx);
  if (wide < 1e-4) return [[x, y - drop]];
  let [low, high] = [0, Math.PI / 2 - 1e-3];
  const straight = (a: number) => (drop - 2 * r * Math.sin(a)) / Math.cos(a);
  for (let i = 0; i < 40; i++) {
    const a = (low + high) / 2;
    if (2 * r * (1 - Math.cos(a)) + straight(a) * Math.sin(a) < wide) low = a;
    else high = a;
  }
  const side = Math.sign(dx);
  const down = elbow(r, 0, r, Math.PI, Math.PI + low);
  const up = elbow(wide - r, -drop, r, low, 0);
  return [...down, ...up].map(([px, py]): Point => [x + side * px, y + py]);
}

/** 橫槓往上擠緊：只要不跟上面的橫槓共用直線就往上挪，層數變少，機器才不會太高。回傳每條橫槓在第幾層 */
function pack({ columns, rows }: Ladder) {
  const next = Array.from({ length: columns }, () => 0);
  const busy = new Set<string>();
  const level = rows.map(
    (row) =>
      new Map(
        row.map((gap) => {
          const at = Math.max(next[gap], next[gap + 1]);
          next[gap] = next[gap + 1] = at + 1;
          busy.add(`${gap},${at}`).add(`${gap + 1},${at}`);
          return [gap, at];
        }),
      ),
  );
  return { level, busy, levels: Math.max(1, ...next) };
}

/**
 * 把格子變成管道：直線是往下的管子，橫槓是兩條管子交會，兩邊的彈珠都往下走；閒著的直管稍微往旁邊彎。
 * 左邊一條管子往上，接到最上面的橫管，再分到每個名字底下。頭尾對齊版面上的名字與結果，foot 是最底下的高度。
 */
export function layTubes(ladder: Ladder, foot: number): Run {
  const { columns, rows } = ladder;
  const { level, busy, levels: used } = pack(ladder);
  // 層數太少就補直管，機器才不會一局高一局矮
  const levels = Math.max(used, Math.ceil(rows.length * 0.65));
  const width = columns * GAP;
  const height = (levels + 1.1) * PITCH;
  const top = foot + height - TUBE;
  const first = top - PITCH * 0.8 + TUBE;
  const seed = rows.reduce((sum, row, r) => row.reduce((s, gap) => (s * 31 + gap * 7 + r) % 9973, sum), columns);
  const free = (c: number, at: number) => at >= 0 && at < levels && !busy.has(`${c},${at}`);
  /** 第 c 條在第 at 層的上緣往旁邊偏多少：上下兩層都閒著才偏 */
  const lean = (c: number, at: number) => (free(c, at - 1) && free(c, at) ? GAP * 0.26 * (hash(c + at, seed) < 0.5 ? -1 : 1) : 0);
  const columnX = (c: number, at: number) => -width / 2 + (c + 0.5) * GAP + lean(c, at);

  const liftX = -width / 2 - LAUNCHER.x;
  const sweep = 0.9;
  const lift: Point[] = [[liftX, foot + LAUNCHER.y], ...elbow(liftX + sweep, top - sweep, sweep, Math.PI, Math.PI / 2)];

  const routes = Array.from({ length: columns }, (_, player) => {
    const jumps = new Map<number, number>();
    const { points } = trace(ladder, player);
    for (let i = 1; i < points.length - 1; i += 2) {
      const [from, row] = points[i];
      const to = points[i + 1][0];
      jumps.set(level[row - 1].get(Math.min(from, to))!, to);
    }
    let c = player;
    const x = columnX(c, 0);
    const before: Point[] = [...lift, [x - TURN, top]];
    const out: Point[] = [...before, ...elbow(x - TURN, top - TURN, TURN, Math.PI / 2, 0).slice(1), [x, first]];
    for (let at = 0; at < levels; at++) {
      const here = columnX(c, at);
      c = jumps.get(at) ?? c;
      out.push(...shift([here, first - at * PITCH], columnX(c, at + 1) - here, PITCH, TURN));
    }
    out.push([columnX(c, levels), foot]);
    return { ...resample(out), feed: measure(before).reduce((a, b) => a + b, 0) };
  });
  const queueX = liftX - MAGAZINE;
  const spot = foot + LAUNCHER.y + BALL;
  const queue = resample([[queueX, top], ...shift([queueX, spot + PITCH], MAGAZINE, PITCH, TURN)]);
  const clear = queue.points.findLastIndex(([x]) => liftX - x > BALL * 2 + 0.06);
  const gate = queue.length * (1 - clear / (queue.points.length - 1));
  return { routes, width, height, magazine: { ...queue, feed: 0, gate } };
}

/** s 走了多遠，u 偏離管子中間多少；done 是到底停住了 */
export type Marble = { s: number; u: number; vs: number; vu: number; age: number; moving: boolean; done: boolean };

/** 走到 s 的位置與方向 */
export function along({ points, length }: Route, s: number) {
  const f = Math.max(0, Math.min(1, s / length)) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(f));
  const [a, b] = [points[i], points[i + 1]];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { x: a[0] + (b[0] - a[0]) * (f - i), y: a[1] + (b[1] - a[1]) * (f - i), tx: (b[0] - a[0]) / long, ty: (b[1] - a[1]) / long };
}

/** 排隊的彈珠：d 是離發射位置多遠，v 是往下滾的速度 */
export type Waiting = { d: number; v: number };

/** 排隊的往前滾一步：第一顆到發射的位置，其他的在 gate 後面一顆貼一顆。line 照順序，回傳還有沒有在動 */
export function shuffleUp({ gate }: Magazine, line: Waiting[], seconds: number) {
  let moving = false;
  line.forEach((ball, i) => {
    const stop = i ? gate + (i - 1) * BALL * 2.04 : 0;
    ball.v += 26 * seconds;
    ball.d -= ball.v * seconds;
    // 還沒停好就不能超過前面那顆
    const floor = i > 1 ? Math.max(stop, line[i - 1].d + BALL * 2.04) : stop;
    if (ball.d > floor) moving = true;
    else {
      if (floor > stop + 1e-4) moving = true;
      ball.d = floor;
      ball.v = 0;
    }
  });
  return moving;
}

const TICK = 1 / 120;
/** 彈簧把彈珠送上去的速度：輕輕拉、拉到底；衝上去會慢下來，但一定到得了 */
const SHOT = [15, 24] as const;
const CRUISE = 13;
/** 往下滾的速度 */
const PACE = 4.6;

export function createMarbles({ routes }: Run) {
  const r = BALL;
  const marbles: Marble[] = routes.map(() => ({ s: 0, u: 0, vs: 0, vu: 0, age: 0, moving: false, done: false }));
  const room = TUBE - r;
  const paces = routes.map((_, k) => PACE * (0.94 + 0.12 * hash(k, 3)));
  // 往下滾了平常兩倍的時間還沒到底就不再被撞，保證每顆都會結束
  const patience = routes.map(({ length, feed }) => ((length - feed) / PACE) * 2);
  let spare = 0;

  function tick() {
    const active: { k: number; marble: Marble; x: number; y: number; tx: number; ty: number }[] = [];
    marbles.forEach((marble, k) => {
      if (!marble.moving) return;
      const route = routes[k];
      if (marble.s < route.feed) {
        // 還在發射的管子裡：前後都是同一個方向，不會撞在一起
        marble.vs = Math.max(CRUISE, marble.vs - 9 * TICK);
        marble.s += marble.vs * TICK;
        if (marble.s >= route.feed) marble.vs = Math.min(marble.vs, paces[k] * 1.6);
        return;
      }
      const here = along(route, marble.s);
      const ahead = along(route, marble.s + 0.12);
      // 陡的地方快、平的地方慢，被撞回頭也會再滾下來
      marble.vs += (paces[k] * (0.6 + 0.7 * Math.max(0, -here.ty)) - marble.vs) * 3.2 * TICK;
      // 過彎被甩到外側
      const curve = (here.tx * ahead.ty - here.ty * ahead.tx) / 0.12;
      marble.vu += (-60 * marble.u - 9 * marble.vu - curve * marble.vs * marble.vs) * TICK;
      marble.s = Math.max(route.feed, marble.s + marble.vs * TICK);
      marble.u += marble.vu * TICK;
      if (Math.abs(marble.u) > room) {
        marble.u = Math.sign(marble.u) * room;
        marble.vu *= -0.35;
      }
      marble.age += TICK;
      if (marble.s >= route.length) {
        Object.assign(marble, { s: route.length, u: 0, vs: 0, vu: 0, moving: false, done: true });
        return;
      }
      if (marble.age < patience[k]) {
        const at = along(route, marble.s);
        active.push({ k, marble, tx: at.tx, ty: at.ty, x: at.x - at.ty * marble.u, y: at.y + at.tx * marble.u });
      }
    });
    for (let i = 0; i < active.length; i++)
      for (let j = i + 1; j < active.length; j++) {
        const [a, b] = [active[i], active[j]];
        const apart = Math.hypot(b.x - a.x, b.y - a.y);
        if (apart >= r * 2) continue;
        // 管子裡錯不開身：低的那顆先過，另一顆被撞回頭；一樣高就看編號抽
        const level = Math.abs(a.y - b.y) < r * 0.3;
        const [first, second] = (level ? hash(a.k, b.k) < 0.5 : a.y < b.y) ? [a, b] : [b, a];
        const nx = (second.x - first.x) / (apart || 1);
        const ny = (second.y - first.y) / (apart || 1);
        // 世界方向拆回各自管子的前後、左右
        const gap = r * 2 - apart;
        const firstS = -(nx * first.tx + ny * first.ty);
        const secondS = nx * second.tx + ny * second.ty;
        const hit = first.marble.vs * -firstS + first.marble.vu * (ny * first.tx - nx * first.ty) - second.marble.vs * secondS - second.marble.vu * (ny * second.tx - nx * second.ty);
        // 被撞的整段退開，過的那顆只往前讓
        second.marble.s = Math.max(routes[second.k].feed, second.marble.s - gap / Math.max(0.35, Math.abs(secondS)));
        first.marble.s += gap * 0.3 * Math.max(0, firstS);
        if (hit <= 0) continue;
        second.marble.vs = Math.min(second.marble.vs, -0.3 * paces[second.k] - hit * 0.35);
        second.marble.vu += hit * 0.5 * (ny * second.tx - nx * second.ty);
        first.marble.vs = Math.max(paces[first.k] * 0.45, first.marble.vs * 0.75);
        first.marble.vu -= hit * 0.5 * (ny * first.tx - nx * first.ty);
      }
  }

  return {
    marbles,
    /** power 是彈簧拉了幾成 */
    release(player: number, power = 1) {
      const marble = marbles[player];
      if (marble && !marble.done && !marble.moving) Object.assign(marble, { moving: true, vs: SHOT[0] + (SHOT[1] - SHOT[0]) * power });
    },
    finish(player: number) {
      const marble = marbles[player];
      if (marble) Object.assign(marble, { s: routes[player].length, u: 0, moving: false, done: true });
    },
    /** 回傳這次到底的人 */
    advance(seconds: number): number[] {
      const before = marbles.map((m) => m.done);
      for (spare += seconds; spare >= TICK; spare -= TICK) tick();
      return marbles.flatMap((m, i) => (m.done && !before[i] ? [i] : []));
    },
  };
}
