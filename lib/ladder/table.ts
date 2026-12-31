// 彈珠台演到哪裡：什麼時候重蓋、彈珠排隊、彈簧、發射、滾動、木牌翻面、鏡頭要框哪裡。不碰畫面，每一格算好位置放著，
// three.js 版（components/draw/ladder-tubes.js）與自己的引擎（components/draw-lite/machines/ladder.ts）照著擺。
// 管子怎麼接、彈珠怎麼滾在 tubes.ts，形狀在 shapes.ts。座標都是台座的座標，還沒縮小（layout.k）。
import { linear } from "@/lib/gl/toon-color";
import type { V3 } from "@/lib/gl/math";
import { quatAxisAngle, quatMul, type Quat } from "@/lib/gl/quat";
import { ballOf, colorOf } from "./colors";
import { buildLadder, MAX_PLAYERS as MAX, type Ladder } from "./game";
import { labelOf } from "./sign";
import { along, BALL, createMarbles, LAUNCHER, layTubes, MAGAZINE, shuffleUp, TUBE, type Run, type Waiting } from "./tubes";

/** labels 是每塊木牌上的結果，還沒打開的是 null；loaded 是幾顆彈珠已經進到排隊的管子；started 是發射彈珠的人，done 是已經到底的人 */
export interface TableView { ladder: Ladder; labels: (string | null)[]; loaded: number; started: number[]; done: number[]; focus: number | null }

/** 管子中線離背板多遠；整台在島上最寬多少，再寬就等比縮小，鏡頭靠近一點看起來還是一樣大 */
export const FACE = 0.85;
const WIDE = 17;
/** 超過這麼多人就不一次看整台，鏡頭跟著彈珠走。近看時至少框這麼大；設定畫面最多擺這麼多條 */
const CLOSE = 7, NEAR = { w: 8, h: 9.5 }, SAMPLE = 7;
/** 鏡頭跟得多緊；最後一顆到底後停多久才回發射器（毫秒） */
const FOLLOW = 4, LINGER = 900;
/** 管子底部離地多高、木牌中心在管子底下多遠 */
const FOOT = 2.5, SIGN = 1.02;
/** 自動發射時拉多久、一起發射時每顆隔多久、示範時每顆隔多久進管子、木牌翻多久（毫秒） */
const DRAW_MS = 420, VOLLEY_MS = 110, DEMO_MS = 260, FLIP_MS = 420;
/** 彈簧最多壓多少、整條多高 */
export const STROKE = 0.65, SPRING = 1.2;
export const PANEL = "#8fbfe0";
/** 顏色都是線性的 */
const COLORS = Array.from({ length: MAX }, (_, i) => linear(colorOf(i))), PALE = linear(PANEL);
export const BODIES = COLORS.map((_, i) => linear(ballOf(i).body)), BANDS = COLORS.map((_, i) => linear(ballOf(i).band));
const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const turn = (x: number, y: number, z: number, angle: number) => { const l = Math.hypot(x, y, z) || 1; return quatAxisAngle([x / l, y / l, z / l], angle); };

interface Area { x: number; y: number; w: number; h: number }
/** 一局的擺法。plate 是背板（外框再大 0.9），box 是鏡頭看整台要框的範圍 */
export interface Layout {
  k: number; box: Area; plate: Area; lever: [number, number]; funnel: [number, number]; signs: number[]; collars: [number, number][];
  /** 玻璃管的中線：發射管與橫管大家共用，只有最後一條是完整的，其他從自己的彎頭開始 */
  tubes: [number, number][][];
}
function layout({ routes, width: W, height: H, magazine }: Run): Layout {
  const left = LAUNCHER.x + MAGAZINE + 1.05, right = 0.4, under = 1.75, wide = W + left + right, high = H + under + 0.7, mid = (right - left) / 2, level = FOOT + (H + 0.7 - under) / 2;
  return {
    k: Math.min(1, WIDE / (wide + 0.9)), box: { x: mid, y: level, w: wide + 1.4, h: high + 1.6 }, plate: { x: mid, y: level, w: wide, h: high },
    lever: [-W / 2 - LAUNCHER.x, FOOT], funnel: [magazine.points[0][0], magazine.points[0][1] + 0.16],
    signs: routes.map((_, i) => -W / 2 + (i + 0.5) * (W / routes.length)), collars: routes.map(({ points }) => points[points.length - 1]),
    tubes: [magazine.points, ...routes.map((r, i) => (i === routes.length - 1 ? r.points : r.points.slice(Math.floor((r.feed / r.length) * (r.points.length - 1)))))],
  };
}

export interface BallPose { x: number; y: number; scale: number; q: Quat }
/** start、count 是走過的路要畫的索引 */
export interface TrailPose { start: number; count: number; z: number; color: V3 }
/** 木牌：text 是現在寫的字（還沒寫是 null），angle 是繞 x 軸翻了多少 */
export interface SignPose { text: string | null; angle: number }

export function createTable() {
  // 鏡頭：cam 是現在框的範圍，seen 是最後一次有彈珠在動的時間與框的地方
  let cam: Area | null = null, seen = { at: -1e9, x: 0, y: 0, w: 0, h: 0 };
  let course: Run, plan: Layout, run: ReturnType<typeof createMarbles>, key = "", last = 0, builds = 0, spins: { q: Quat; x: number; y: number }[] = [];
  let demo: { n: number; ladder: Ladder | null; at: number; off: boolean; all: number[]; rest?: number } = { n: 0, ladder: null, at: 0, off: false, all: [] };
  // hand 是手拉了幾成；shot 是上一次放開的時間與力道；queue 是等著發射的人；auto 是機器自己拉的起點；loaded 是下一顆推上來的時間
  let hand = 0, shot = { at: -1e9, power: 0, spare: false }, queue: number[] = [], auto: { at: number; ms: number; far: number } | null = null, loaded = -1e9, plunge = 0;
  // 排隊的彈珠（照編號），null 是還沒進管子；fresh 是這張格子剛擺好
  let waiting: (Waiting | null)[] = [], fresh = true;
  // 每塊木牌要寫什麼、什麼時候開始翻
  let faces: { text: string; at: number; set: boolean; shown: string | null; angle: number }[] = [];
  let balls: BallPose[] = [], trails: TrailPose[] = [];

  /** 木牌寫上結果，還沒打開的是「？」；換字時翻一圈，側面朝前那一刻才換。回傳還有沒有在翻 */
  function hang(labels: TableView["labels"] | null, now: number, still: boolean) {
    let flipping = false;
    course.routes.forEach((_, i) => {
      const text = labelOf(labels?.[i]), face = (faces[i] ??= { text, at: -1e9, set: false, shown: null, angle: 0 });
      if (face.text !== text) Object.assign(face, { text, at: still ? -1e9 : now, set: false });
      const k = Math.min(1, (now - face.at) / FLIP_MS), e = k * k * (3 - 2 * k);
      if (k >= 0.5 && !face.set) { face.shown = text; face.set = true; }
      if (k < 1) flipping = true;
      face.angle = (e < 0.5 ? e : e - 1) * Math.PI;
    });
    return flipping;
  }

  /** count 顆已經進管子：新來的從入口掉下去，前面走了後面就往前滾。snap 直接排好。回傳還有沒有在動 */
  function line(count: number, dt: number, snap: boolean) {
    if (fresh) snap = true; fresh = false;
    const { magazine } = course, idle: Waiting[] = [];
    run.marbles.forEach((b, i) => { if (b.moving || b.done || i >= count) waiting[i] = null; else idle.push((waiting[i] ??= { d: magazine.length, v: 3 })); });
    if (!snap) return shuffleUp(magazine, idle, dt);
    for (let i = 0; i < 300 && shuffleUp(magazine, idle, 1 / 30); i++);
    return false;
  }

  /** 照順序發射 started 裡還沒出發的人；手剛放開就用手的力道，不然機器自己拉。回傳彈簧還有沒有在動 */
  function launch(started: number[], now: number) {
    const here = (p: number) => run.marbles[p] && !run.marbles[p].moving && !run.marbles[p].done;
    queue = queue.filter((p) => started.includes(p) && here(p));
    // 管子裡怎麼排就怎麼出去
    queue.push(...started.filter((p) => here(p) && !queue.includes(p))); queue.sort((a, b) => a - b);
    const fire = (power: number) => { run.release(queue.shift()!, power); auto = null; loaded = now; };
    let pull = hand; const set = queue.length > 0 && waiting[queue[0]]?.d === 0;
    if (queue.length) {
      if (set && shot.spare && now - shot.at < 400) { shot.spare = false; fire(shot.power); }
      else {
        auto ??= { at: now, ms: now - loaded < 300 ? VOLLEY_MS : DRAW_MS, far: now - loaded < 300 ? 0.45 : 1 };
        const k = Math.min(1, (now - auto.at) / auto.ms); pull = auto.far * (1 - (1 - k) ** 2);
        if (k === 1 && set) { shot = { at: now, power: pull, spare: false }; fire(0.8); }
      }
    } else auto = null;
    // 放開後彈回去，抖幾下才停
    const t = (now - shot.at) / 1000, ringing = t < 0.7; if (!auto && !hand) pull = ringing ? shot.power * Math.exp(-t * 8) * Math.cos(t * 42) : 0;
    plunge = Math.max(-0.2, pull);
    return ringing || queue.length > 0 || now - loaded < 300;
  }

  function place(focus: number | null, now: number) {
    const { routes, magazine } = course, floor = plan.collars[0][1] + TUBE * 0.35 + BALL;
    // 拉太輕打不上去，跳一下又掉回來
    const hop = shot.spare ? (now - shot.at) / 1000 : 1, up = hop < 0.4 ? shot.power * 5 * hop * (1 - hop / 0.4) : 0;
    trails = []; balls = run.marbles.map((marble, player) => {
      const route = routes[player], wait = waiting[player], idle = !marble.moving && !marble.done, here = wait ? along(magazine, magazine.length - wait.d) : along(route, marble.s);
      const spin = (spins[player] ??= { q: turn(0.3, 0.2, 0.9, player * 1.7 + 0.5), x: here.x, y: here.y }), home = wait ? 0 : Math.max(0, 1 - marble.s);
      const x = here.x - here.ty * marble.u, y = Math.max(floor, here.y + here.tx * marble.u + home * BALL + (wait?.d === 0 ? up : 0));
      const mx = x - spin.x, my = y - spin.y, moved = Math.hypot(mx, my); if (moved > 1e-4 && moved < 2) spin.q = quatMul(turn(-my / moved, mx / moved, 0, moved / BALL), spin.q); spin.x = x; spin.y = y;
      const part = (s: number) => Math.floor((s / route.length) * (route.points.length - 1)), head = part(route.feed + TUBE * 2.6), faded = focus !== null && player !== focus, hue = COLORS[player];
      trails.push({ start: head * 6, count: Math.max(0, part(marble.s) - head) * 6, z: FACE - TUBE * (player === focus ? 0.72 : 0.9 - (player / MAX) * 0.15), color: faded ? (hue.map((c, i) => c + (PALE[i] - c) * 0.55) as V3) : hue });
      return { x, y, scale: idle && !wait ? 0 : BALL, q: spin.q };
    });
  }

  function shape(ladder: Ladder) {
    const next = `${ladder.columns}|${ladder.rows.map((row) => row.join()).join(";")}`;
    if (next === key) return;
    course = layTubes(ladder, FOOT); plan = layout(course); run = createMarbles(course); builds++;
    key = next; faces = []; spins = []; waiting = []; fresh = true; queue = []; auto = null;
  }

  /**
   * 這一刻該框哪裡。人少就一直看整台；人多時彈珠還在進管子、或全部到底了看整台，等發射時看發射器，有彈珠在動就把動的全框進來：
   * 一顆是特寫，一起發射會自己拉遠，剩最後幾顆又靠近。回傳鏡頭還有沒有在動
   */
  function film(ready: boolean, aspect: number, dt: number, now: number, still: boolean) {
    const all = plan.box, fit = (o: { x?: number; y?: number; w: number; h: number }): Area => { const h = Math.max(o.h, o.w / aspect); return { x: o.x ?? 0, y: o.y ?? 0, h, w: h * aspect }; };
    const whole = fit(all), tiny = whole.h > NEAR.h * 1.9 || course.routes.length > CLOSE, near = fit(NEAR);
    let want = whole;
    if (tiny && ready && !run.marbles.every((b) => b.done)) {
      const [lx, ly] = plan.lever, spots = run.marbles.flatMap((b, i) => { if (!b.moving) return []; const p = along(course.routes[i], b.s); return [[p.x + (p.tx * b.vs) / FOLLOW, p.y + (p.ty * b.vs) / FOLLOW]]; });
      if (spots.length && queue.length) spots.push([lx, ly + 2]);
      if (spots.length) {
        const xs = spots.map((p) => p[0]), ys = spots.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        seen = { at: now, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0 + 5, h: y1 - y0 + 5 };
      }
      want = fit(now - seen.at < LINGER ? { ...seen, w: Math.max(seen.w, NEAR.w), h: Math.max(seen.h, NEAR.h) } : { x: lx, y: ly + 3, ...NEAR });
      if (want.h > whole.h) want = { ...whole };
      // 不拍到機器外面；這個方向比機器還寬就置中
      for (const [c, d] of [["x", "w"], ["y", "h"]] as const) { const spare = (all[d] - want[d]) / 2; want[c] = spare > 0 ? Math.max(all[c] - spare, Math.min(all[c] + spare, want[c])) : all[c]; }
      if (near.h > whole.h) want = whole;
    }
    const k = still || !cam ? 1 : 1 - Math.exp(-dt * FOLLOW), slow = still || !cam ? 1 : 1 - Math.exp(-dt * 2.6);
    cam ??= { ...want }; cam.x += (want.x - cam.x) * k; cam.y += (want.y - cam.y) * k; cam.h += (want.h - cam.h) * slow; cam.w = cam.h * aspect;
    // LINGER 到了要回發射器，期間也不能停
    return now - seen.at < LINGER + 100 || Math.abs(want.x - cam.x) + Math.abs(want.y - cam.y) + Math.abs(want.h - cam.h) > 0.01;
  }
  const since = (now: number) => Math.min(0.1, Math.max(0, (now - last) / 1000));
  const advance = (now: number) => { const landed = run.advance(since(now)); last = now; return landed; };

  return {
    /** 重蓋過幾次：變了就照 layout 與 routes 換形狀 */
    get builds() { return builds; },
    get layout() { return plan; },
    get routes() { return course.routes; },
    /** 彈簧拉了幾成（放開會彈過頭，到 -0.2） */
    get plunge() { return plunge; },
    get balls() { return balls; },
    get trails() { return trails; },
    sign: (i: number): SignPose => ({ text: faces[i].shown, angle: faces[i].angle }),
    /** 手拉了幾成；變成 0 就是放開 */
    pull(k: number, now: number) { if (!k && hand) shot = { at: now, power: hand, spare: true }; hand = k; },
    /** 遊戲中：started 要發射的、done 已經揭曉的。回傳還有沒有在動、這次誰到底 */
    play({ ladder, labels, loaded: count, started, done, focus }: TableView, aspect: number, now: number, still: boolean) {
      if (!demo.off) { cam = null; seen.at = -1e9; }
      shape(ladder); demo.off = true;
      const landed: number[] = [], dt = since(now);
      for (const p of done) if (!run.marbles[p]?.done) run.finish(p);
      if (still) for (const p of started) if (run.marbles[p] && !run.marbles[p].done) { run.finish(p); landed.push(p); }
      const rolling = line(count, dt, still), ringing = launch(started, now); landed.push(...advance(now)); place(focus, now);
      const flipping = hang(labels, now, still), panning = film(count >= run.marbles.length, aspect, dt, now, still);
      return { busy: ringing || rolling || flipping || panning || run.marbles.some((s) => s.moving), landed };
    },
    /** 鏡頭要框的範圍（台座的座標）；還沒開始過是 null */
    get frame() { if (!cam) return null; const { k } = plan; return { x: cam.x * k, y: cam.y * k, z: FACE * k, w: cam.w * k, h: cam.h * k }; },
    /** 拉桿的左下與右上 */
    lever: (): [V3, V3] => { const [x, y] = plan.lever; return [[x - 0.75, y - 0.45, FACE], [x + 0.75, y + LAUNCHER.y + 0.4, FACE]]; },
    /** 排隊管子的入口與一顆彈珠的寬度，畫面上的彈珠飛到這裡 */
    mouth: (): [V3, V3] => { const [x, y] = course.magazine.points[0]; return [[x, y + 0.35, FACE], [x + BALL, y + 0.35, FACE]]; },
    /** 還沒開始：幾個人就幾條管子，太多只擺前幾條；now 給了就一顆一顆發射示範。回傳有沒有東西動了 */
    demo(people: number, now?: number) {
      const n = Math.max(2, Math.min(SAMPLE, people)), before = builds; if (n !== demo.n) demo = { n, ladder: buildLadder(n, random(41 + n)), at: 0, off: true, all: Array.from({ length: n }, (_, i) => i) };
      if (demo.off) { key = ""; demo.off = false; demo.at = now ?? 0; hand = 0; }
      let busy = now === undefined;
      shape(demo.ladder!); hang(null, now ?? 0, true);
      if (now !== undefined) {
        const t = now - demo.at - 500, rolling = line(Math.max(0, Math.min(n, Math.ceil(t / DEMO_MS))), since(now), false), ringing = launch(t > n * DEMO_MS + 900 ? demo.all : [], now), landed = advance(now);
        busy = builds !== before || rolling || ringing || landed.length > 0 || run.marbles.some((s) => s.moving);
        if (run.marbles.every((s) => s.done)) { demo.rest ??= now; if (now - demo.rest > 1500) { demo.rest = undefined; demo.off = true; } }
      } else line(n, 0, true);
      place(null, now ?? 1e9);
      return busy;
    },
  };
}
/** 第 i 塊木牌的中心高度；木牌、字離中心前後多遠由畫的人決定 */
export const SIGN_Y = FOOT - SIGN;
/** 掛木牌的繩子的高度 */
export const ROPE_Y = FOOT - 0.3;
export type Table = ReturnType<typeof createTable>;
