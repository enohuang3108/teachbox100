// 首頁的人、羊、鴨子：照 components/home/islands/folk.js 的 tick 搬過來（關節用 lib/gl/node.ts 的 Node，寫法跟 three.js 一樣）。
// 每種部位一批重複擺放，每一格把關節的世界矩陣寫回那一批。
/* @animals */
import { moveAnimal } from "@/components/home/islands/animals/motion";
import { proportions, type AnimalKind } from "@/components/home/islands/animals/proportions";
/* @end */
import { Node } from "@/lib/gl/node";
import { identity, type V3 } from "@/lib/gl/math";
import type { Draw, Geo, Mat } from "@/lib/gl/renderer";

export interface FolkFile {
  /** 舞台上一層（land）固定的世界矩陣 */
  parent: number[];
  joints: { parent: number; p: V3; r: V3; s: V3 }[];
  sets: { geo: Geo; m: number; cast: boolean; colors: number; joints: number[] }[];
  actors: {
    kind?: AnimalKind;
    root: number; body: number; top: number; neck: number; legs: number[]; arms: number[];
    home: V3; turn: number; phase: number; to: V3 | null; pose: "wait" | "up" | null; sheep: boolean; duck: boolean;
  }[];
  end: number;
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** three.js 的 MathUtils.smoothstep */
const smoothstep = (x: number, min: number, max: number) => { if (x <= min) return 0; if (x >= max) return 1; const t = (x - min) / (max - min); return t * t * (3 - 2 * t); };
const dist = (a: Node["position"], b: V3) => Math.hypot(a.x - b[0], a.y - b[1], a.z - b[2]);

export function createFolk(F: FolkFile, mats: Mat[], geo: (g: Geo) => Geo, colors: (at: number, n: number) => Float32Array) {
  const joints = F.joints.map((j) => { const n = new Node(); n.position.set(...j.p); n.rotation.set(...j.r); n.scale.set(...j.s); return n; });
  F.joints.forEach((j, i) => { if (j.parent >= 0) joints[j.parent].add(joints[i]); });
  const stage = joints[0], parent = Float32Array.from(F.parent);
  const draws: Draw[] = F.sets.map((x) => ({
    geo: geo(x.geo), mat: mats[x.m], model: identity(), cast: x.cast, receive: false, lazyShadow: true,
    instances: { count: x.joints.length, matrices: new Float32Array(x.joints.length * 16), colors: colors(x.colors, x.joints.length * 3) },
  }));
  const J = (i: number) => joints[i];
  const actors = F.actors.map((a) => ({
    /* @animals */
    kind: a.kind, rest: a.kind && proportions[a.kind],
    /* @end */
    root: J(a.root), body: J(a.body), top: a.top >= 0 ? J(a.top) : null, neck: a.neck >= 0 ? J(a.neck) : null,
    legs: a.legs.map(J), arms: a.arms.map(J), home: a.home, to: a.to, turn: a.turn, phase: a.phase, pose: a.pose,
    sheep: a.sheep, duck: a.duck, near: 0, walked: 0,
  }));
  let cheer = 0;
  function write() {
    stage.updateWorld(parent);
    F.sets.forEach((x, k) => {
      const m = draws[k].instances!.matrices;
      x.joints.forEach((j, i) => m.set(joints[j].matrixWorld, i * 16));
      draws[k].dirty = true;
    });
  }
  /** loco：車頭在哪（land 的單位）。火車靠近時大家轉頭揮手，羊抬起頭來 */
  function tick(t: number, dt: number, loco: V3) {
    cheer = Math.max(0, cheer - dt * 0.6);
    for (const a of actors) {
      const u = t + a.phase, close = Math.max(cheer, dist(a.root.position, loco) < 19 ? 1 : 0);
      a.near += (close - a.near) * (1 - Math.exp(-dt * 5));
      const n = a.near;
      if (a.duck) { a.body.position.y = Math.sin(u * 1.8) * 0.05 + n * Math.abs(Math.sin(u * 6)) * 0.2; a.root.position.z = a.home[2] + Math.sin(u * 0.25) * 1.6; a.body.rotation.x = Math.sin(u * 1.3) * 0.06; continue; }
      let step = 0;
      if (a.to) {
        // 在兩點之間來回散步，到頭停一下再轉身；火車來了就停下來看
        a.walked += dt * (1 - n);
        const gap = Math.hypot(a.to[0] - a.home[0], a.to[1] - a.home[1], a.to[2] - a.home[2]);
        const go = gap / (a.sheep ? 1.5 : 2.4), lap = go + 2.6, k = (a.walked + a.phase) % (lap * 2), back = k > lap, s = smoothstep(Math.min(1, (k % lap) / go), 0, 1), w = back ? 1 - s : s;
        a.root.position.set(a.home[0] + (a.to[0] - a.home[0]) * w, a.home[1] + (a.to[1] - a.home[1]) * w, a.home[2] + (a.to[2] - a.home[2]) * w);
        step = s > 0.01 && s < 0.99 ? 1 - n : 0;
        const want = Math.atan2(-(a.to[2] - a.home[2]), a.to[0] - a.home[0]) + (back ? Math.PI : 0), turn = Math.atan2(Math.sin(want - a.turn), Math.cos(want - a.turn));
        a.turn += turn * (1 - Math.exp(-dt * 4));
      }
      // 對著火車轉一點點，不整個人轉過去
      const aim = Math.atan2(-(loco[2] - a.root.position.z), loco[0] - a.root.position.x) - a.turn, look = clamp(Math.atan2(Math.sin(aim), Math.cos(aim)), -0.7, 0.7) * n;
      a.root.rotation.y = a.turn + look * 0.5;
      /* @animals */
      if (a.kind && !a.sheep) { moveAnimal(a, u, step, look, cheer); continue; }
      /* @end */
      const pace = Math.sin(u * (a.sheep ? 7 : 8));
      a.legs.forEach((leg, i) => { leg.rotation.z = (a.sheep ? [1, -1, -1, 1][i] * 0.42 : (i ? -1 : 1) * 0.5) * pace * step + (a.sheep ? [0.06, -0.1, 0.12, -0.04][i] : 0); });
      if (a.sheep) {
        // 低頭吃草一陣子、抬頭嚼幾下
        const graze = smoothstep(Math.sin(u * 0.45), -0.2, 0.25) * (1 - n) * (1 - step);
        a.neck!.rotation.set(0, look * 0.5, -graze * 0.95 + Math.sin(u * 5) * 0.05 * graze); a.neck!.position.y = 1.92 - graze * 0.55;
        a.body.position.y = Math.abs(pace) * 0.06 * step + Math.abs(Math.sin(u * 6)) * 0.35 * cheer;
        continue;
      }
      const wave = a.pose === "wait" ? n : 0, up = a.pose === "up" ? 1 : 0;
      a.body.position.y = Math.abs(pace) * 0.09 * step + Math.abs(Math.sin(u * 5)) * (0.12 * up + 0.16 * n + 0.2 * cheer);
      a.top!.rotation.set(Math.sin(u * 1.3) * 0.025 + pace * 0.06 * step, 0, -0.03);
      a.neck!.rotation.set(0, look * 0.5, 0);
      a.arms.forEach((arm, i) => {
        const s = i ? 1 : -1, swing = pace * 0.5 * step * s;
        // rotation.x 把手往外張：0 是垂下，接近 π 是舉高
        const lift = up ? 2.62 + Math.sin(u * 5 + i) * 0.12 : i ? 0.3 + wave * (2.25 + Math.sin(u * 9) * 0.32) : 0.3 + cheer * 2;
        arm.rotation.set(-s * lift, 0, swing);
      });
    }
    write();
  }
  tick(0, 1, [1e4, 0, 0]);
  return { draws, tick, cheer() { cheer = 1; } };
}
