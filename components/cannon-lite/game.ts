// 城堡戰的遊戲邏輯：照 components/cannon/engine.js 的 createBattlefield 一段一段搬過來（開砲、命中、崩塌、碎塊、
// 粒子、火、逃跑的小人、火隕石與閃電、運鏡），改用自己的引擎（lib/gl/）。形狀與材質都從場景檔來。
import { identity, invert, type M4, type V3 } from "@/lib/gl/math";
import { decompose, Obj, quatFromUnitVectors } from "@/lib/gl/obj";
import type { BasicMat, Draw, Geo, Mat } from "@/lib/gl/renderer";
import { ivyGeo } from "./ivy";
import type { createRig, Pose } from "./rig";
import type { parseScene } from "./scene";

type Rig = ReturnType<typeof createRig>;
type File = ReturnType<typeof parseScene>["file"];
type FileNode = File["teams"][number]["castle"];

// ---------- 小工具：向量、顏色 ----------
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const dist = (a: V3, b: V3) => len(sub(a, b));
const rnd = Math.random;
/** three.js 的 Color.set：sRGB 十六進位換成線性 */
const linear = (hex: string): V3 => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4); }) as V3;
const UP: V3 = [0, 1, 0];
const ZERO16 = new Float32Array(16);

export interface GameEvents {
  land: (id: number) => void;
  collapsed: (side: number) => void;
  flash: (strength: number) => void;
}

/** 首頁用（scene.js 傳給 createBattlefield 的 bare）：地面高度由外面給。城堡戰不用給 */
export interface FieldOptions {
  /** 這一點（世界座標）的地面高；null 是掉出地形外 */
  ground?: (p: V3) => number | null;
}

export function createGame(file: File, f32: (at: number, n: number) => Float32Array, rig: Rig, { reducedMotion, events, ground, runner }: { reducedMotion: boolean; events: GameEvents;
  /** 逃跑的小人：紅隊、藍隊各一個形狀，共用一個材質 */
  runner: { geos: [Geo, Geo]; mat: Mat; size?: number } } & FieldOptions) {
  const shape = (g: number) => file.shapes[g];
  const mat = (m: number) => file.mats[m];
  const P = file.prefabs;
  const G = Object.fromEntries(Object.entries(P.geos).map(([k, g]) => [k, shape(g as number)])) as Record<keyof typeof P.geos, Geo>;
  const M = Object.fromEntries(Object.entries(P.mats).map(([k, m]) => [k, mat(m as number)])) as Record<keyof typeof P.mats, Mat>;
  const scene = new Obj();
  const I = identity();
  const refresh = () => scene.update(I);
  const glow = (color: string, opacity = 1, double = false): BasicMat => ({ k: "basic", color: linear(color), opacity, transparent: true, double });
  const meshObj = (geo: Geo, m: Mat, cast = true, receive = true) => new Obj({ geo, mat: m, model: I, cast, receive });

  // ---------- 城堡、大砲：照檔案的父子關係蓋 ----------
  function build(n: FileNode): Obj {
    const o = new Obj(
      (n.g !== undefined || n.ivy) && n.m !== undefined
        ? {
            geo: n.ivy ? ivyGeo(n.ivy) : shape(n.g!), mat: mat(n.m), model: I, cast: !!n.cast, receive: !!n.receive,
            ...(n.count !== undefined && n.inst !== undefined
              ? { instances: { count: n.count, matrices: f32(n.inst, n.count * 16).slice(), colors: n.colors ? f32(n.colors, n.count * 3).slice() : null } }
              : {}),
          }
        : undefined,
      f32(n.matrix, 16),
    );
    if (n.hidden) o.visible = false;
    o.add(...n.children.map(build));
    (o as Obj & { flag?: boolean; barrel?: boolean }).flag = !!n.flag;
    (o as Obj & { flag?: boolean; barrel?: boolean }).barrel = !!n.barrel;
    return o;
  }
  const find = (o: Obj, key: "flag" | "barrel") => { const out: Obj[] = []; o.traverse((c) => (c as Obj & Record<string, boolean>)[key] && out.push(c)); return out; };

  type Piece = { type: "inst" | "mesh"; im?: Obj; idx?: number; m?: Obj; p: V3; alive: boolean; supports: Piece[]; need: number; tint: number; crack: number };
  type Fire = { g: Obj; parts: { o: Obj; s: number; ph: number }[]; acc: number; sAcc: number; anchor: Piece | null; scale: number };
  type Castle = { root: Obj; pieces: Piece[]; plan: ({ p: V3; r: number; final?: false } | { final: true })[]; step: number; reserved: number; hp: number; done: boolean; emitters: { p: V3; acc: number }[]; fires: Fire[]; id: number };
  const cfg = { hp: 10 };
  let castleSeq = 0;
  const flags: Obj[] = [];
  const ISL = file.isl;

  const teams = file.teams.map((t, i) => {
    const island = new Obj(undefined, t.castleParent);
    scene.add(island);
    const cannonG = build(t.cannon);
    island.add(cannonG);
    return { i, side: t.side, data: t, island, cannon: { g: cannonG, barrel: find(cannonG, "barrel")[0], kick: 0 }, castle: null as unknown as Castle };
  });
  function makeCastle(t: (typeof teams)[number]): Castle {
    const root = build(t.data.castle);
    t.island.add(root);
    flags.push(...find(root, "flag"));
    const pieces: Piece[] = t.data.pieces.map((pc) => ({
      type: pc.type, ...(pc.type === "inst" ? { im: root.children[pc.im!], idx: pc.idx } : { m: root.children[pc.child!] }),
      p: pc.p as V3, alive: true, supports: [], need: pc.need, tint: 1, crack: 0,
    }));
    t.data.pieces.forEach((pc, k) => (pieces[k].supports = pc.supports.map((s) => pieces[s]).filter(Boolean)));
    return { root, pieces, plan: planFor(t), step: 0, reserved: 0, hp: cfg.hp, done: false, emitters: [], fires: [], id: ++castleSeq };
  }
  /** 照耐久從打擊點表挑：耐久 n 就打 n-1 個點，最後一下全倒 */
  function planFor(t: (typeof teams)[number]): Castle["plan"] {
    const T = t.data.targets as { p: V3; r: number }[], n = cfg.hp - 1, picks: { p: V3; r: number }[] = [];
    for (let i = 0; i < n; i++) picks.push(T[n <= 1 ? 0 : Math.round((i * (T.length - 1)) / (n - 1))]);
    return [...picks, { final: true }];
  }
  teams.forEach((t) => (t.castle = makeCastle(t)));
  refresh();

  // ---------- 地形高度（碎塊、小人落地用） ----------
  const heightAt = (tiers: File["teams"][number]["tiers"], x: number, z: number) => {
    if (Math.abs(x) > ISL.w / 2 || Math.abs(z) > ISL.d / 2) return null;
    let h = 0;
    for (const tr of tiers) if (Math.abs(x - tr.x) < tr.w / 2 - 0.05 && Math.abs(z - tr.z) < tr.d / 2 - 0.05) h = Math.max(h, tr.h);
    return h;
  };
  const groundAt = (p: V3) => {
    if (ground) return ground(p);
    const side = p[0] < 0 ? -1 : 1, t = teams[side < 0 ? 0 : 1];
    const lx = side < 0 ? p[0] + ISL.cx : ISL.cx - p[0], lz = side < 0 ? p[2] : -p[2];
    return heightAt(t.data.tiers, lx, lz);
  };

  // ---------- 碎塊 ----------
  // 碎塊：零件（屋頂、塔）本身就是物件，直接拿來飛；城磚不另外做物件，在原本那批磚裡改它自己的矩陣，
  // 城堡全倒時繪製次數不會多（three.js 版每塊磚都變成一個物件，全倒時多畫上百次）
  type Debris = { o: Obj; v: V3; w: V3; half: number; cid: number; rest: boolean; slot?: { draw: Draw; at: number; inv: M4 } };
  const debris: Debris[] = [];
  function kill(c: Castle, pc: Piece, mode: "blast" | "fall", fromW?: V3) {
    if (!pc.alive) return;
    pc.alive = false;
    let o: Obj, slot: Debris["slot"];
    if (pc.type === "inst") {
      const d = pc.im!.draw!, at = pc.idx! * 16;
      const world = new Float32Array(16);
      multiplyInto(world, pc.im!.world, d.instances!.matrices.subarray(at, at + 16));
      // 只拿來算位置的物件，不加進場景、不畫
      o = new Obj();
      const { p, q, s } = decompose(world);
      o.position = p; o.quaternion = q; o.scale = s;
      slot = { draw: d, at, inv: invert(identity(), pc.im!.world) };
    } else {
      o = pc.m!;
      o.attachTo(scene);
    }
    const v: V3 = [(rnd() - 0.5) * 0.8, 0, (rnd() - 0.5) * 0.8];
    if (mode === "blast" && fromW) {
      const dd = norm([o.position[0] - fromW[0], 0, o.position[2] - fromW[2]]);
      const k = 3 + rnd() * 3;
      v[0] += dd[0] * k; v[2] += dd[2] * k; v[1] = 3.5 + rnd() * 4;
    }
    const spin = mode === "blast" ? 9 : 2.5;
    o.euler();
    debris.push({ o, v, w: [(rnd() - 0.5) * spin, (rnd() - 0.5) * 3, (rnd() - 0.5) * spin], half: 0.5, cid: c.id, rest: false, slot });
  }
  function propagate(c: Castle) {
    for (let changed = true; changed;) {
      changed = false;
      for (const pc of c.pieces) {
        if (!pc.alive || !pc.supports.length) continue;
        if (pc.supports.filter((s) => s.alive).length < pc.need) { kill(c, pc, "fall"); changed = true; }
      }
    }
  }

  // ---------- 粒子池：一般（閃光、碎屑煙）、煙（由深變淺、隨風飄）、火星 ----------
  const PN = 600, pp = new Float32Array(PN * 3), pv = new Float32Array(PN * 3), pl = new Float32Array(PN), pm = new Float32Array(PN), ps = new Float32Array(PN), pk = new Uint8Array(PN), pt = new Float32Array(PN * 3);
  const puffDraw: Draw = { geo: G.puff, mat: M.puff, model: I, cast: false, receive: false, instances: { count: 0, matrices: new Float32Array(PN * 16), colors: new Float32Array(PN * 3) } };
  let pIdx = 0;
  const SMOKE0 = linear("#55515f"), SMOKE1 = linear("#d6d2e0"), WIND: V3 = [0.45, 0, 0.18];
  function puff(x: number, y: number, z: number, { size = 0.5, life = 0.8, vx = 0, vy = 1, vz = 0, color = "#ffffff", jitter = 0.6, kind = 0 } = {}) {
    const i = (pIdx = (pIdx + 1) % PN);
    pp[i * 3] = x; pp[i * 3 + 1] = y; pp[i * 3 + 2] = z;
    pv[i * 3] = vx + (rnd() - 0.5) * jitter; pv[i * 3 + 1] = vy + (rnd() - 0.5) * jitter; pv[i * 3 + 2] = vz + (rnd() - 0.5) * jitter;
    pl[i] = pm[i] = life; ps[i] = size; pk[i] = kind; pt.set(linear(color), i * 3);
  }
  const smoke = (p: V3, big = 1) => puff(p[0] + (rnd() - 0.5) * 0.35, p[1], p[2] + (rnd() - 0.5) * 0.35, { size: (0.22 + rnd() * 0.12) * big, life: 2.6 + rnd() * 0.8, vy: 1.1, jitter: 0.25, kind: 1 });
  const CN = 300, cp = new Float32Array(CN * 3), cv = new Float32Array(CN * 3), cl = new Float32Array(CN), cr = new Float32Array(CN * 3);
  const chipDraw: Draw = { geo: G.chip, mat: M.chip, model: I, cast: false, receive: false, instances: { count: 0, matrices: new Float32Array(CN * 16), colors: null } };
  let cIdx = 0;
  function chip(p: V3, speed = 6) {
    const i = (cIdx = (cIdx + 1) % CN);
    cp.set(p, i * 3); cv.set([(rnd() - 0.5) * speed, 2 + rnd() * speed * 0.8, (rnd() - 0.5) * speed], i * 3); cl[i] = 1.6 + rnd(); cr.set([rnd() * 6, rnd() * 6, rnd() * 6], i * 3);
  }
  function explosion(p: V3, big = 1) {
    puff(p[0], p[1], p[2], { size: 1.1 * big, life: 0.12, vy: 0, jitter: 0, color: "#fff4c8" });
    for (let i = 0; i < 9 * big; i++) { const a = rnd() * 6.28; puff(p[0], p[1], p[2], { size: 0.4 + rnd() * 0.35 * big, life: 0.3 + rnd() * 0.2, vx: Math.cos(a) * 4, vy: 1 + rnd() * 3, vz: Math.sin(a) * 4, color: i % 3 ? "#ffb04a" : "#ffe08a" }); }
    for (let i = 0; i < 12 * big; i++) puff(p[0] + (rnd() - 0.5) * 1.2, p[1] - 0.3 + (rnd() - 0.5) * 0.8, p[2] + (rnd() - 0.5) * 1.2, { size: 0.22 + rnd() * 0.22 * big, life: 0.9 + rnd() * 0.7, vy: 0.6, jitter: 2.4, color: i % 2 ? "#e3dfec" : "#cfc9da" });
    for (let i = 0; i < 14 * big; i++) chip(p, 6 + big * 2);
  }

  // ---------- 火 ----------
  function addFire(c: Castle, pW: V3, scale = 1) {
    const g = new Obj();
    scene.add(g);
    const parts = ([[M.fireR, 0, 0, 1.0], [M.fireO, 0.24, 0.12, 0.72], [M.fireY, -0.16, -0.14, 0.55], [M.fireY, 0.04, 0.02, 0.42]] as [Mat, number, number, number][]).map(([m, x, z, s]) => {
      const o = meshObj(G.flame, m, false, false);
      o.position = [x * scale, 0, z * scale];
      o.euler();
      g.add(o);
      return { o, s: s * scale, ph: rnd() * 6 };
    });
    const f: Fire = { g, parts, acc: 0, sAcc: 0, anchor: null, scale };
    placeFire(c, f, pW);
    c.fires.push(f);
  }
  function placeFire(c: Castle, f: Fire, pW: V3) {
    refresh();
    const local = transform(invert(identity(), c.root.world), pW);
    let best: Piece | null = null;
    for (const pc of c.pieces) {
      if (!pc.alive || pc.type !== "inst") continue;
      const dh = Math.hypot(pc.p[0] - local[0], pc.p[2] - local[2]);
      if (dh < 1.1 && pc.p[1] < local[1] + 0.4 && (!best || pc.p[1] > best.p[1])) best = pc;
    }
    f.anchor = best;
    if (best) f.g.position = c.root.toWorld(add(best.p, [0, 0.35, 0]));
    else { const p: V3 = [...pW]; p[1] = (groundAt(p) ?? 0) + 0.02; f.g.position = p; }
  }

  // ---------- 開砲與命中 ----------
  type Shell = {
    ti: number; dmg: number; first: number; final: boolean; from?: V3; to: V3; t: number; dur: number; m: Obj | null; pos: V3; done: boolean; cine: boolean;
    onLand: (() => void) | null; power?: "meteor" | "lightning" | null; tick?: (dt: number) => boolean; cam?: () => Pose; trail?: number; tt?: number;
  };
  const shells: Shell[] = [];
  let slow = 0, collapseTimer: ReturnType<typeof setTimeout> | undefined;
  const R = rig.rig;

  function fire(ti: number, dmg = 1, strong = false, power: "meteor" | "lightning" | null = null, onLand: (() => void) | null = null) {
    refresh();
    const t = teams[ti], e = teams[1 - ti], c = e.castle;
    if (c.reserved >= c.plan.length) { onLand?.(); return; }
    const first = c.reserved;
    c.reserved = Math.min(c.plan.length, c.reserved + dmg);
    const final = c.reserved >= c.plan.length;
    if (reducedMotion) { impact({ ti, dmg, first, cine: false, final, m: null, power, onLand, to: c.root.toWorld([0, 0, 0]), t: 0, dur: 0, pos: [0, 0, 0], done: false }); return; }
    if (power) return castPower(ti, dmg, first, final, power, onLand);
    const from = t.cannon.barrel.toWorld([0, 1.35, 0]);
    const step = c.plan[first];
    const to = step.final ? c.root.toWorld([-0.4, 3.2, 0]) : c.root.toWorld(step.p);
    const m = meshObj(strong ? G.bigBall : G.ball, M.ball);
    m.position = [...from];
    scene.add(m);
    const cine = strong || final;
    const sh: Shell = { ti, dmg, first, final, from, to, t: 0, dur: 1.25 + dist(from, to) * 0.015, m, pos: m.position, done: false, cine, onLand };
    shells.push(sh);
    t.cannon.kick = 1;
    puff(from[0], from[1], from[2], { size: 1.1, life: 0.14, vy: 0, jitter: 0, color: "#ffd27a" });
    for (let i = 0; i < 6; i++) puff(from[0], from[1], from[2], { size: 0.45, life: 0.9, vy: 0.6, jitter: 1.4, color: "#f4f1f8" });
    R.shake = Math.max(R.shake, 0.12);
    if (!cine) return;
    const cannonW = t.cannon.g.toWorld([0, 0, 0]);
    cannonW[1] = 1;
    R.seq = [
      { dur: 0.45, pose: () => rig.pose({ focus: cannonW, k: 0.36, az: 0.45, el: -0.12, rate: 9 }) },
      { until: () => sh.done, pose: () => rig.pose({ focus: lerp(sh.m!.position, sh.to, 0.35), k: 0.62, az: 0.22, el: -0.04, rate: 3.2 }) },
    ];
  }

  function impact(sh: Shell) {
    sh.onLand?.();
    refresh();
    const e = teams[1 - sh.ti], c = e.castle;
    let pW: V3 = sh.to ? [...sh.to] : c.root.toWorld([0, 0, 0]), final = false;
    for (let k = sh.first; k < Math.min(sh.first + sh.dmg, c.plan.length) && !c.done; k++) {
      const s = c.plan[k];
      c.step = k + 1;
      if (s.final) {
        final = true; c.done = true;
        const center = c.root.toWorld([0, 2, 0]);
        for (const pc of c.pieces) kill(c, pc, pc.type === "inst" && rnd() < 0.55 ? "blast" : "fall", center);
        explosion(center, 2.3); pW = center;
        for (let i = 0; i < 3; i++) addFire(c, add(center, [(rnd() - 0.5) * 4, 0, (rnd() - 0.5) * 4]), 1.8);
        collapseTimer = setTimeout(() => events.collapsed(e.i), reducedMotion ? 0 : sh.power ? 6200 : 3400);
        continue;
      }
      const local = s.p;
      pW = c.root.toWorld(local);
      const alive = c.pieces.filter((pc) => pc.alive && pc.type === "inst").sort((a, b) => dist(a.p, local) - dist(b.p, local));
      let hits = alive.filter((pc) => dist(pc.p, local) < s.r);
      if (hits.length < 3) hits = alive.slice(0, 3);
      hits.forEach((pc) => kill(c, pc, "blast", pW));
      for (const pc of alive) {
        if (!pc.alive) continue;
        const d = dist(pc.p, local);
        if (d < s.r * 2.6) {
          const w = 1 - d / (s.r * 2.6);
          pc.tint = Math.max(0.5, pc.tint * (1 - 0.32 * w));
          pc.crack = Math.min(0.85, pc.crack + 0.55 * w);
          const draw = pc.im!.draw!;
          draw.instances!.colors!.set([pc.tint, pc.tint, 1 - pc.crack], pc.idx! * 3);
          draw.dirty = true;
        }
      }
      propagate(c);
      explosion(pW, sh.cine ? 2.1 : 1.4);
      if (c.emitters.length >= 3) c.emitters.shift();
      c.emitters.push({ p: [...pW], acc: 0 });
      if (c.step >= Math.ceil(c.hp / 2) && c.fires.length < 3) addFire(c, pW, 1.35);
    }
    for (const f of c.fires) if (f.anchor && !f.anchor.alive) placeFire(c, f, [...f.g.position]);
    if (sh.m) scene.remove(sh.m);
    sh.done = true;
    if (sh.power) powerBlast(sh.power, pW, c);
    spawnRunners(e, pW, final ? 10 : sh.power ? 6 : 3);
    if (reducedMotion) return;
    const sg = rnd() < 0.5 ? -1 : 1;
    if (sh.power) {
      R.seq = [{ dur: file.powerCam[sh.power].hold + (final ? 1.5 : 0), pose: sh.cam! }, { dur: 0.9, pose: () => rig.basePose() }];
      R.shake = Math.max(R.shake, final ? 1.0 : 0.6); slow = final ? 0.9 : 0.5;
    } else if (final) {
      R.seq = [{ dur: 3.2, pose: (t) => rig.pose({ focus: pW, k: 0.42, az: 0.25 + t * 0.45, el: 0.1, rate: 2.2 }) }];
      R.shake = 1.0; slow = 0.9;
    } else if (sh.cine) {
      R.seq = [
        { dur: 2.2, pose: () => rig.pose({ focus: pW, k: 0.3, az: 0.55 * sg, el: 0.06, roll: 0.05 * sg, rate: 7 }) },
        { dur: 0.9, pose: () => rig.basePose() },
      ];
      R.shake = Math.max(R.shake, 1.1); slow = 0.5;
    } else R.shake = Math.max(R.shake, 0.45);
  }

  // ---------- 城堡被打時，隊色小人從城堡跑出來，跑到島邊就跳下去 ----------
  /** 身體中心的高度：跳下去時繞這裡往前翻，不是繞腳底甩 */
  const WAIST = 1.6;
  const runners: { g: Obj; roll: Obj; v: V3; vy: number; w: number; air: boolean; t: number; delay: number }[] = [];
  function spawnRunners(e: (typeof teams)[number], pW: V3, n: number) {
    const center = e.castle.root.toWorld([0, 0, 0]);
    for (let i = 0; i < n; i++) {
      const g = new Obj();
      const roll = new Obj(), body = meshObj(runner.geos[e.side < 0 ? 0 : 1], runner.mat);
      roll.position = [0, WAIST, 0]; roll.rotation = [0, 0, 0]; body.position = [0, -WAIST, 0];
      roll.add(body); g.add(roll);
      const size = runner.size ?? 1; g.scale = [size, size, size];
      const a = rnd() * Math.PI * 2, start = add(center, [Math.cos(a) * 3.6, 0, Math.sin(a) * 3.6]);
      g.position = [start[0], groundAt(start) ?? 0, start[2]];
      const away = norm(add(norm([start[0] - center[0], 0, start[2] - center[2]]), [(rnd() - 0.5) * 0.6, 0, (rnd() - 0.5) * 0.6]));
      g.euler();
      scene.add(g);
      runners.push({ g, roll, v: mul(away, 3.2 + rnd() * 1.8), vy: 0, w: 4 + rnd() * 1.5, air: false, t: rnd() * 3, delay: i * 0.12 + rnd() * 0.2 });
    }
  }
  function stepRunners(dt: number) {
    for (let i = runners.length - 1; i >= 0; i--) {
      const r = runners[i], rot = r.g.euler();
      if ((r.delay -= dt) > 0) { r.g.visible = false; continue; }
      r.g.visible = true; r.t += dt;
      const p = r.g.position;
      if (!r.air) {
        p[0] += r.v[0] * dt; p[2] += r.v[2] * dt;
        rot[1] = Math.atan2(r.v[0], r.v[2]);
        const gy = groundAt(p);
        if (gy === null) { r.air = true; r.vy = 6 + rnd() * 2; r.v = mul(r.v, 0.9); continue; }
        p[1] = gy + Math.abs(Math.sin(r.t * 16)) * 0.22;
        rot[2] = Math.sin(r.t * 16) * 0.12;
      } else {
        r.vy -= 18 * dt; p[0] += r.v[0] * dt; p[1] += r.vy * dt; p[2] += r.v[2] * dt;
        rot[2] *= Math.exp(-dt * 8);
        r.roll.rotation![0] += dt * r.w;
        if (p[1] < -40) { scene.remove(r.g); runners.splice(i, 1); }
      }
    }
  }

  // ---------- 強化彈：火隕石、閃電 ----------
  const fx: { t: number; dur: number; tick: (k: number, dt: number) => void; end?: () => void }[] = [];
  const flash = (strength = 1) => { if (!reducedMotion) events.flash(strength); };
  function shockwave(p: V3, color: string, size = 14, dur = 0.7) {
    const mm = glow(color, 0.95, true), m = meshObj(G.wave, mm, false, false);
    m.rotation = [-Math.PI / 2, 0, 0];
    m.position = [p[0], p[1] + 0.2, p[2]];
    scene.add(m);
    fx.push({ t: 0, dur, tick: (k) => { const e = 1 - (1 - k) ** 3; m.scale = [0.5 + e * size, 0.5 + e * size, 0.5 + e * size]; mm.opacity = 0.95 * (1 - k); }, end: () => scene.remove(m) });
  }
  function beam(group: Obj, a: V3, b: V3, r: number, m: Mat) {
    const d = sub(b, a), o = meshObj(G.unitCyl, m, false, false);
    o.position = add(a, mul(d, 0.5));
    o.quaternion = quatFromUnitVectors(UP, norm(d));
    o.scale = [r, len(d), r];
    group.add(o);
  }
  function bolt(top: V3, bottom: V3) {
    const g = new Obj(), core = glow("#fffbd6"), halo = glow("#3aa8ff", 0.75);
    const pts: V3[] = [[...top]], n = 11;
    for (let i = 1; i < n; i++) pts.push(add(lerp(top, bottom, i / n), [(rnd() - 0.5) * 3.2, 0, (rnd() - 0.5) * 3.2]));
    pts.push([...bottom]);
    for (let i = 0; i < pts.length - 1; i++) { beam(g, pts[i], pts[i + 1], 0.22, core); beam(g, pts[i], pts[i + 1], 0.7, halo); }
    for (const at of [3, 6]) {
      let a = pts[at];
      for (let j = 0; j < 3; j++) { const b = add(a, [(rnd() - 0.5) * 5, -3 - rnd() * 3, (rnd() - 0.5) * 5]); beam(g, a, b, 0.08, core); beam(g, a, b, 0.3, halo); a = b; }
    }
    scene.add(g);
    return g;
  }
  // 魔法陣貼圖：雙圓環、六芒星、刻度符文，藍框黃芯（worker 裡用 OffscreenCanvas 畫）
  let magic: OffscreenCanvas | null = null;
  function magicTex() {
    if (magic) return magic;
    const S = 512, cv = new OffscreenCanvas(S, S), g = cv.getContext("2d")!, c = S / 2;
    g.translate(c, c); g.lineCap = "round";
    const ring = (r: number, w: number, col: string) => { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
    g.shadowColor = "#3aa8ff"; g.shadowBlur = 18;
    ring(240, 10, "#2a8cff"); ring(222, 4, "#2a8cff"); ring(150, 6, "#2a8cff"); ring(70, 5, "#ffd23a");
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, r0 = i % 4 ? 226 : 200; g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * 236, Math.sin(a) * 236); g.lineWidth = i % 4 ? 3 : 6; g.strokeStyle = "#2a8cff"; g.stroke(); }
    for (const off of [0, Math.PI / 3]) { g.beginPath(); for (let i = 0; i <= 3; i++) { const a = off + (i / 3) * Math.PI * 2 - Math.PI / 2; if (i) g.lineTo(Math.cos(a) * 215, Math.sin(a) * 215); else g.moveTo(Math.cos(a) * 215, Math.sin(a) * 215); } g.lineWidth = 7; g.strokeStyle = "#ffd23a"; g.stroke(); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.beginPath(); g.arc(Math.cos(a) * 185, Math.sin(a) * 185, 16, 0, Math.PI * 2); g.lineWidth = 4; g.strokeStyle = "#2a8cff"; g.stroke(); }
    return (magic = cv);
  }
  // 魔法陣的平面：xy 上 -0.5..0.5
  const plane: Geo = {
    v: 4, i: 6, min: [-0.5, -0.5, 0], max: [0.5, 0.5, 1], big: false, pos: 0, nor: 0, idx: 0,
    arrays: { pos: Uint16Array.from([0, 0, 0, 65535, 0, 0, 65535, 65535, 0, 0, 65535, 0]), nor: Int8Array.from([0, 0, 0, 0, 0, 0, 0, 0]), idx: Uint16Array.from([0, 1, 2, 0, 2, 3]) },
  };

  function castPower(ti: number, dmg: number, first: number, final: boolean, power: "meteor" | "lightning", onLand: (() => void) | null) {
    const t = teams[ti], e = teams[1 - ti], c = e.castle, step = c.plan[first];
    const to = step.final ? c.root.toWorld([-0.4, 3.2, 0]) : c.root.toWorld(step.p);
    const muzzle = t.cannon.barrel.toWorld([0, 1.35, 0]);
    t.cannon.kick = 1;
    const sh: Shell = { ti, dmg, first, final, to, pos: [...to], done: false, cine: true, power, m: null, onLand, t: 0, dur: 0 };
    const dir = Math.sign(to[0] - muzzle[0]) || 1;
    let cam: () => Pose;
    if (power === "meteor") {
      const PC = file.powerCam.meteor;
      const sky = add(to, [-dir * 16, PC.height, 12]), fall = PC.fall;
      const g = new Obj(), core = meshObj(G.core, glow("#ffe26b"), false, false), shellMat = glow("#ff7a1f", 0.75), shellO = meshObj(G.core, shellMat, false, false), aura = meshObj(G.core, glow("#e8341c", 0.45), false, false);
      core.scale = [1.6, 1.6, 1.6]; shellO.scale = [2.3, 2.3, 2.3]; aura.scale = [3.3, 3.3, 3.3];
      shellO.euler(); aura.euler();
      g.add(core, shellO, aura);
      const tail = meshObj(G.tail, glow("#ff8a2a", 0.45), false, false);
      tail.position = [0, 6, 0];
      g.add(tail);
      g.position = [...sky];
      g.quaternion = quatFromUnitVectors(UP, norm(sub(sky, to)));
      scene.add(g);
      sh.m = g; sh.pos = g.position;
      let tt = 0, acc = 0;
      sh.tick = (dt) => {
        tt += dt;
        if (tt < 0) return false;
        const k = Math.min(1, tt / fall), ee = 0.35 * k + 0.65 * k * k * k;
        sh.tt = tt;
        g.position = lerp(sky, to, ee); sh.pos = g.position;
        shellO.rotation![1] += dt * 9; aura.rotation![0] += dt * 6;
        const s = 1 + Math.sin(tt * 40) * 0.08;
        shellO.scale = [2.3 * s, 2.3 * s, 2.3 * s]; aura.scale = [3.3 * (2 - s), 3.3 * (2 - s), 3.3 * (2 - s)];
        acc += dt;
        while (acc > 0.022) {
          acc -= 0.022;
          const p = g.position;
          puff(p[0], p[1], p[2], { size: 1.2 + rnd() * 0.7, life: 0.6, vy: 0.5, jitter: 1.2, color: rnd() < 0.5 ? "#4a4650" : "#a9a5ae" });
          puff(p[0], p[1], p[2], { size: 0.16, life: 1, vy: 1.5, jitter: 5, color: "#ff9a2a", kind: 2 });
        }
        if (rnd() < 0.5) R.shake = Math.max(R.shake, 0.08 + k * 0.25);
        return k >= 1;
      };
      const castleMid = add(c.root.toWorld([0, 0, 0]), [0, 3, 0]);
      cam = () => {
        const u = Math.min(1, Math.max(0, ((sh.tt ?? 0) - PC.chaseSec) / Math.max(0.1, fall - PC.chaseSec))), up = PC.up0 + (PC.up1 - PC.up0) * u;
        const flat = norm([sky[0] - to[0], 0, sky[2] - to[2]]), back: V3 = [flat[0], up, flat[2] + PC.side];
        const focus = lerp(sh.pos, castleMid, PC.follow);
        return rig.rawPose(focus, Math.max(PC.near, dist(sh.pos, focus) * PC.chase + 8), back, PC.rate);
      };
    } else {
      const PC = file.powerCam.lightning;
      const top = add(to, [0, 18, 0]);
      const tex = magicTex(), tilt = new Obj();
      scene.add(tilt);
      const layers = [{ y: 18, size: 24 }, { y: 14.5, size: 17 }, { y: 11.5, size: 11 }].map(({ y, size }, i) => {
        const mm: BasicMat = { k: "basic", color: [1, 1, 1], opacity: 0, transparent: true, double: true, map: tex };
        const m = meshObj(plane, mm, false, false);
        m.position = [to[0], to[1] + y, to[2]];
        m.rotation = [-Math.PI / 2, 0, 0];
        m.scale = [size * 0.01, size * 0.01, size * 0.01];
        tilt.add(m);
        return { m, mm, size, at: 0.6 + i * 0.45, spin: i % 2 ? -1 : 1 };
      });
      const pillarMat = glow("#3aa8ff", 0), pillar = meshObj(G.unitCyl, pillarMat, false, false);
      pillar.position = lerp(top, to, 0.5);
      pillar.scale = [2.2, top[1] - to[1], 2.2];
      scene.add(pillar);
      let tt = 0, cur: Obj | null = null;
      const clear = () => { if (cur) { scene.remove(cur); cur = null; } };
      const strike = (big: boolean) => { clear(); cur = bolt(top, to); flash(big ? 1.3 : 0.5); };
      sh.tick = (dt) => {
        tt += dt;
        for (const L of layers) {
          const open = Math.min(1, Math.max(0, (tt - L.at) / 0.7)), s = L.size * (0.01 + (1 - (1 - open) ** 3));
          L.m.scale = [s, s, s]; L.mm.opacity = open; L.m.rotation![2] += dt * (1.2 + tt * 2) * L.spin;
        }
        pillarMat.opacity = Math.min(0.6, Math.max(0, tt - 1.6) * 0.5);
        if (tt > 0.6 && rnd() < 0.7) { const a = rnd() * 6.28; puff(top[0] + Math.cos(a) * 9.5, top[1], top[2] + Math.sin(a) * 9.5, { size: 0.14, life: 0.6, vy: -6, jitter: 0.6, color: rnd() < 0.5 ? "#3aa8ff" : "#ffe94d", kind: 2 }); }
        if (tt < 3.0) return false;
        strike(true);
        scene.remove(pillar);
        let hits = 0;
        fx.push({
          t: 0, dur: 0.9,
          tick(k, d) {
            if (hits < 2 && k > 0.12 + hits * 0.15) { hits++; strike(false); }
            if (k > 0.6) clear();
            for (const L of layers) { L.m.rotation![2] += d * 5 * L.spin; L.mm.opacity = k < 0.3 ? 1 : Math.max(0, 1 - (k - 0.3) / 0.4); }
          },
          end: () => { clear(); scene.remove(tilt); },
        });
        return true;
      };
      cam = () => rig.rawPose(add(c.root.toWorld([0, 0, 0]), [0, PC.fy, 0]), PC.dist, [-dir, PC.up, PC.side], PC.rate);
    }
    sh.cam = cam;
    shells.push(sh);
    R.shake = Math.max(R.shake, 0.2);
    R.seq = [{ until: () => sh.done, pose: cam }];
    if (power === "meteor") { const p = cam(); R.cur = { focus: [...p.focus], dist: p.dist, az: p.az, el: p.el, roll: 0 }; }
  }
  function powerBlast(power: "meteor" | "lightning", p: V3, c: Castle) {
    const meteor = power === "meteor";
    flash(meteor ? 1.1 : 0.9);
    shockwave(p, meteor ? "#ff8a2a" : "#3aa8ff", meteor ? 13 : 9, 0.8);
    shockwave(p, meteor ? "#ffd84d" : "#ffe94d", meteor ? 7 : 5, 0.45);
    explosion(p, 3);
    if (meteor) {
      const ballMat = glow("#ff7a1f", 0.9), innerMat = glow("#ffe26b"), ball = meshObj(G.core, ballMat, false, false), inner = meshObj(G.core, innerMat, false, false);
      ball.position = [...p]; inner.position = [...p];
      scene.add(ball, inner);
      fx.push({ t: 0, dur: 0.75, tick: (k) => { const e = 1 - (1 - k) ** 2, a = 1 + e * 7, b = 0.6 + e * 4.5 * (1 - k); ball.scale = [a, a, a]; inner.scale = [b, b, b]; ballMat.opacity = 0.9 * (1 - k) ** 1.5; innerMat.opacity = 1 - k; }, end: () => { scene.remove(ball); scene.remove(inner); } });
      for (let i = 0; i < 70; i++) { const a = rnd() * 6.28, r = rnd() * 1.6; puff(p[0] + Math.cos(a) * r, p[1], p[2] + Math.sin(a) * r, { size: 0.9 + rnd() * 0.9, life: 0.6 + rnd() * 0.5, vx: Math.cos(a) * 2, vy: 7 + rnd() * 9, vz: Math.sin(a) * 2, jitter: 1, color: i % 3 ? "#ff6a1f" : "#ffd45a" }); }
      for (let i = 0; i < 40; i++) puff(p[0], p[1] + 1, p[2], { size: 0.14, life: 1.6, vy: 5, jitter: 12, color: "#ffcf4a", kind: 2 });
      for (let i = 0; i < 8; i++) smoke(add(p, [(rnd() - 0.5) * 4, rnd() * 3, (rnd() - 0.5) * 4]), 2.2);
      if (c.fires.length < 4) addFire(c, p, 1.6);
    } else {
      for (let i = 0; i < 60; i++) { const a = rnd() * 6.28; puff(p[0], p[1] + 0.5, p[2], { size: 0.16, life: 0.7 + rnd() * 0.5, vx: Math.cos(a) * (8 + rnd() * 8), vy: 2 + rnd() * 8, vz: Math.sin(a) * (8 + rnd() * 8), jitter: 2, color: i % 2 ? "#3aa8ff" : "#ffe94d", kind: 2 }); }
      for (let i = 0; i < 24; i++) { const a = rnd() * 6.28; puff(p[0], p[1], p[2], { size: 0.7 + rnd() * 0.6, life: 0.35, vx: Math.cos(a) * 6, vy: 2, vz: Math.sin(a) * 6, color: i % 2 ? "#3aa8ff" : "#9fe0ff" }); }
      for (let i = 0; i < 6; i++) smoke(add(p, [(rnd() - 0.5) * 3, rnd() * 2, (rnd() - 0.5) * 3]), 2);
    }
  }

  // ---------- 每格更新 ----------
  // 首頁：垮掉的城堡過幾秒從地上長回來（scene.js 的 stepCastles）
  let grow: { root: Obj; base: V3; t: number } | null = null;
  function stepGrow(dt: number) {
    if (!grow) return;
    grow.t += dt / 0.7;
    const k = Math.min(1, grow.t), e = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2, w = Math.min(1, 0.6 + 0.4 * e), b = grow.base;
    grow.root.scale = [b[0] * w, b[1] * e + 0.001, b[2] * w];
    if (k >= 1) { grow.root.scale = [...b]; grow = null; }
  }

  function step(time: number, dtReal: number) {
    stepGrow(dtReal);
    const dt = dtReal * (slow > 0 ? 0.32 : 1);
    slow = Math.max(0, slow - dtReal);
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i];
      if (s.tick) { if (s.tick(dt)) { impact(s); shells.splice(i, 1); } continue; }
      s.t += dt / s.dur;
      const k = Math.min(1, s.t), p = lerp(s.from!, s.to, k);
      p[1] += Math.sin(k * Math.PI) * (3 + dist(s.from!, s.to) * 0.12);
      s.m!.position = p; s.pos = p;
      s.trail = (s.trail || 0) + dt;
      if (s.trail > 0.03) { s.trail = 0; puff(p[0], p[1], p[2], { size: s.dmg > 1 ? 0.2 : 0.14, life: 0.45, vy: 0, jitter: 0.08, color: s.dmg > 1 ? "#ffc4ad" : "#ebe7f4" }); }
      if (k >= 1) { impact(s); shells.splice(i, 1); }
    }
    for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; const k = Math.min(1, f.t / f.dur); f.tick(k, dt); if (k >= 1) { f.end?.(); fx.splice(i, 1); } }
    for (const t of teams) { t.cannon.kick = Math.max(0, t.cannon.kick - dt * 3); t.cannon.barrel.position[0] = -t.cannon.kick * 0.35; }
    for (const d of debris) {
      if (d.rest) continue;
      d.v[1] -= 18 * dt;
      d.o.position = add(d.o.position, mul(d.v, dt));
      const rot = d.o.euler();
      rot[0] += d.w[0] * dt; rot[1] += d.w[1] * dt; rot[2] += d.w[2] * dt;
      const gy = groundAt(d.o.position), y = d.o.position[1];
      if (gy !== null && y < gy + d.half && y > gy - 1 && d.v[1] < 0) {
        d.o.position[1] = gy + d.half; d.v[1] *= -0.25; d.v[0] *= 0.55; d.v[2] *= 0.55; d.w = mul(d.w, 0.45);
        if (len(d.v) < 0.6) d.rest = true;
      }
      if (d.o.position[1] < -40) { d.rest = true; d.o.visible = false; }
      if (d.slot) {
        // 城磚：照新的位置寫回那批磚的矩陣（磚的矩陣在城堡座標裡）
        const m = d.slot.draw.instances!.matrices;
        if (!d.o.visible) m.set(ZERO16, d.slot.at);
        else { d.o.update(I); multiplyInto(m.subarray(d.slot.at, d.slot.at + 16), d.slot.inv, d.o.world); }
        d.slot.draw.dirty = true;
      }
    }
    for (const t of teams) {
      const c = t.castle;
      for (const em of c.emitters) { em.acc += dt; if (em.acc > 0.16) { em.acc = 0; smoke(em.p, 1.5); } }
      for (const f of c.fires) {
        f.acc += dt; f.sAcc += dt;
        for (const { o, s, ph } of f.parts) {
          const fl = 1 + Math.sin(time * 17 + ph) * 0.14 + Math.sin(time * 29 + ph * 2) * 0.08;
          o.scale = [s * (2 - fl) * 0.9, s * fl, s * (2 - fl) * 0.9];
          const r = o.euler(); r[2] = Math.sin(time * 7 + ph) * 0.12; r[0] = Math.cos(time * 6 + ph) * 0.1;
        }
        const p = f.g.position;
        if (f.acc > 0.07) { f.acc = 0; puff(p[0] + (rnd() - 0.5) * 0.4 * f.scale, p[1] + 0.8 * f.scale, p[2] + (rnd() - 0.5) * 0.4 * f.scale, { size: 0.06, life: 0.9, vy: 2.4, jitter: 0.7, color: rnd() < 0.5 ? "#ffd45a" : "#ff9a3a", kind: 2 }); }
        if (f.sAcc > 0.2) { f.sAcc = 0; smoke(add(p, [0, 1.3 * f.scale, 0]), 1.6); }
      }
    }
    // 粒子：活著的排在最前面，count 就是顆數
    let live = 0;
    const pmx = puffDraw.instances!.matrices, pcol = puffDraw.instances!.colors!;
    for (let i = 0; i < PN; i++) {
      if (pl[i] <= 0) continue;
      pl[i] -= dt;
      if (pl[i] <= 0) continue;
      const k = 1 - pl[i] / pm[i];
      let s: number;
      if (pk[i] === 1) {
        pv[i * 3 + 1] *= 0.99;
        pp[i * 3] += (pv[i * 3] + WIND[0] * k * 2) * dt; pp[i * 3 + 1] += pv[i * 3 + 1] * dt; pp[i * 3 + 2] += (pv[i * 3 + 2] + WIND[2] * k * 2) * dt;
        s = ps[i] * (0.6 + 2.6 * k) * (k > 0.75 ? (1 - k) / 0.25 : 1);
        pt.set(lerp(SMOKE0, SMOKE1, Math.min(1, k * 1.6)), i * 3);
      } else if (pk[i] === 2) {
        for (let a = 0; a < 3; a++) pp[i * 3 + a] += pv[i * 3 + a] * dt;
        pv[i * 3] += Math.sin(i + pl[i] * 9) * dt * 2;
        s = ps[i] * (1 - k);
      } else {
        pv[i * 3 + 1] *= 0.985;
        for (let a = 0; a < 3; a++) { pv[i * 3 + a] *= 0.97; pp[i * 3 + a] += pv[i * 3 + a] * dt; }
        s = ps[i] * (0.65 + 0.9 * k) * (k > 0.7 ? (1 - k) / 0.3 : 1);
      }
      pmx.set([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, pp[i * 3], pp[i * 3 + 1], pp[i * 3 + 2], 1], live * 16);
      pcol.set(pt.subarray(i * 3, i * 3 + 3), live * 3);
      live++;
    }
    puffDraw.instances!.count = live;
    puffDraw.dirty = true;
    live = 0;
    const cmx = chipDraw.instances!.matrices;
    for (let i = 0; i < CN; i++) {
      if (cl[i] <= 0) continue;
      cl[i] -= dt;
      if (cl[i] <= 0) continue;
      cv[i * 3 + 1] -= 18 * dt;
      for (let a = 0; a < 3; a++) cp[i * 3 + a] += cv[i * 3 + a] * dt;
      const p: V3 = [cp[i * 3], cp[i * 3 + 1], cp[i * 3 + 2]], gy = groundAt(p);
      if (gy !== null && p[1] < gy + 0.08 && p[1] > gy - 0.6) { cp[i * 3 + 1] = gy + 0.08; cv[i * 3 + 1] *= -0.3; cv[i * 3] *= 0.5; cv[i * 3 + 2] *= 0.5; }
      const s = Math.min(1, cl[i] / 0.3), o = new Obj();
      o.position = [cp[i * 3], cp[i * 3 + 1], cp[i * 3 + 2]];
      o.rotation = [cr[i * 3] * cl[i], cr[i * 3 + 1] * cl[i], cr[i * 3 + 2] * cl[i]];
      o.scale = [s, s, s];
      o.update(I);
      cmx.set(o.world, live * 16);
      live++;
    }
    chipDraw.instances!.count = live;
    chipDraw.dirty = true;
    flags.forEach((f, i) => { f.euler()[1] = Math.sin(time * 3 + i) * 0.35; });
    stepRunners(dt);
    refresh();
  }

  function resetCastle(t: (typeof teams)[number]) {
    const c = t.castle;
    for (const r of runners.splice(0)) scene.remove(r.g);
    for (let i = debris.length - 1; i >= 0; i--) if (debris[i].cid === c.id) { if (!debris[i].slot) scene.remove(debris[i].o); debris.splice(i, 1); }
    for (let i = shells.length - 1; i >= 0; i--) if (shells[i].ti !== t.i) { if (shells[i].m) scene.remove(shells[i].m!); shells.splice(i, 1); }
    c.fires.forEach((f) => scene.remove(f.g));
    t.island.remove(c.root);
    for (const f of find(c.root, "flag")) flags.splice(flags.indexOf(f), 1);
    t.castle = makeCastle(t);
    refresh();
  }

  /** 這一格要畫的：會動的物件、粒子、碎石 */
  function draws(out: Draw[]) {
    scene.traverse((o) => o.draw && o.draw.visible !== false && out.push(o.draw));
    out.push(puffDraw, chipDraw);
    return out;
  }

  return {
    step,
    draws,
    fire,
    reset(next: number) {
      clearTimeout(collapseTimer);
      cfg.hp = next;
      slow = 0;
      rig.showcase(null);
      R.seq = []; R.shake = 0;
      teams.forEach(resetCastle);
    },
    /** 遊戲中有東西在動（陰影要重畫）：砲彈、碎塊、火、小人、長回來的城堡 */
    busy: () => shells.length > 0 || debris.some((d) => !d.rest) || runners.length > 0 || fx.length > 0 || grow !== null,
    /** 冒一團煙（首頁的火車煙、鋪軌清掉樹石用同一套粒子） */
    puff,
    /** 這一隊的城堡垮了（首頁用：過幾秒 regrow） */
    collapsed: (i: number) => teams[i].castle.done,
    /** 首頁：這一隊的城堡重蓋，從地上長回來 */
    regrow(i: number) {
      resetCastle(teams[i]);
      const root = teams[i].castle.root;
      grow = { root, base: [...root.scale] as V3, t: 0 };
      root.scale = [root.scale[0] * 0.6, 0.001, root.scale[2] * 0.6];
    },
    /** three.js 版的 field.busy(side)：這一隊城堡垮了、或還有砲彈在飛（首頁的隕石、火車經過的齊射照這個決定開不開） */
    busyAt: (i: number) => teams[i].castle.done || shells.length > 0,
    islands: teams.map((t) => t.island.world),
    /** 一開始照老師存的耐久排打擊順序（還沒開砲前換耐久不用重蓋：城堡長得一樣，只差打哪裡） */
    setHp(hp: number) {
      cfg.hp = hp;
      for (const t of teams) if (!t.castle.reserved) { t.castle.plan = planFor(t); t.castle.hp = hp; }
    },
  };
}

function multiplyInto(out: M4, a: ArrayLike<number>, b: ArrayLike<number>) {
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return out;
}
function transform(m: ArrayLike<number>, [x, y, z]: V3): V3 {
  return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
}
