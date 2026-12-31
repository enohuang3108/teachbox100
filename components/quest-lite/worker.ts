// 勇者大冒險自己的引擎：跑在 worker 的 OffscreenCanvas 上（lib/gl/stage.ts 的共用舞台）。
// 山谷、七隻怪、寶箱、招式都由 three.js 版匯出，會動的留著關節；關節怎麼動（poses.ts）、站位、路線與節奏（route.ts）跟 three.js 版同一份。
// 出招、命中、崩塌、碎片照 components/quest/engine.js 逐段搬過來，鏡頭在 camera.ts。
// 走到了（arrival）、打中了（contact）傳回主執行緒，頁面照這兩個時間點往下走；seq 是最後收到的那份狀態，過期的主執行緒不理。
// 打包：node scripts/launcher/build-worker.mjs quest
import { BOSS, lineup, MONSTERS } from "@/components/quest/foes";
import { bladeShape, BLADES, chestPose, flow, jointsOf, poses, puff, strikePose, turnCore, type Joints, type Pose, type Strike } from "@/components/quest/poses";
import type { QuestView } from "@/components/quest/QuestStage";
import { clamp, contactTime, dice, LEAP_MS, mix, RISE_MS, route, SEED, smooth, stations, summit, type FoeKey } from "@/components/quest/route";
import { createFolk, type FolkFile } from "@/components/home-lite/folk";
import { SHIELD, TIER } from "@/lib/quest/game";
import { identity, transform, type V3 } from "@/lib/gl/math";
import { Node } from "@/lib/gl/node";
import { decompose, eulerFromQuat, type Q } from "@/lib/gl/obj";
import { rotate } from "@/lib/gl/quat";
import type { BasicMat, Draw, Geo, Mat, Renderer, ToonMat } from "@/lib/gl/renderer";
import type { SceneFile } from "@/lib/gl/scene-file";
import { flatGeo, icosahedronShape, tetrahedronShape } from "@/lib/gl/shapes";
import { runStage } from "@/lib/gl/stage";
import { createCamera, type Returning, type Trip } from "./camera";
import { createSprites, glowMat, linear, shapeOf } from "./sprites";
import type { FirstView } from "./unit";

interface QuestFile extends SceneFile {
  /** 碎片的顏色 */
  named: Record<string, number>;
  extra: { chimney: V3; flock: { joints: FolkFile["joints"]; sets: number[][]; actors: FolkFile["actors"] } };
}
const COLOR = { shield: "#79ece0", core: "#ffd75e" };
const WORLD = identity();
const rnd = dice(SEED);
const camera = createCamera();
const sprites = createSprites(() => stage);

// ---------- 怪物 ----------
interface Foe {
  key: FoeKey; station: (typeof stations)[FoeKey]; at: V3; hide: V3; boss: boolean; phase: number;
  /** 場景檔送到之前是空的 */
  body: { holder: Node; model: Node; joints: Joints<Node>; pose: Pose; mats: ToonMat[] } | null;
  visible: boolean; hitAt: number; attackAt: number; heavy: boolean; side: number; slammed: boolean;
}
const cast: Foe[] = [...MONSTERS, BOSS].map(({ key }) => {
  const station = stations[key];
  return {
    key, station, at: station.at, hide: station.hide ?? station.at, boss: key === BOSS.key, phase: rnd() * 6, body: null,
    visible: true, hitAt: -1e9, attackAt: -1e9, heavy: false, side: 1, slammed: false,
  };
});
const boss = cast[cast.length - 1], foes = cast.slice(0, -1);
const foeAt = (s: QuestView) => (s.stage >= s.monsters ? boss : cast.find((f) => f.key === lineup(s.monsters)[s.stage].key)!);
const bossJoint = (name: string) => boss.body!.joints(name);

const worldOf = (n: Node): V3 => {
  let top = n;
  while (top.parent) top = top.parent;
  top.updateWorld(WORLD);
  return [n.matrixWorld[12], n.matrixWorld[13], n.matrixWorld[14]];
};
const isMesh = (n: Node) => n.draws.length > 0;

// ---------- 粒子：命中閃光、碎片 ----------
interface Fx { o: Node; draws: Draw[]; born: number; life: number; size: number; grow: number; vel: V3 | null; fall: number; spin: [number, number] | null; glow: BasicMat | null }
const fx: Fx[] = [];
const shard = flatGeo(icosahedronShape()), crystalShard = flatGeo(tetrahedronShape());
const ice: BasicMat = { k: "basic", color: linear(COLOR.shield) };
const toon = (color: string): Mat => stage.file!.mats[stage.file!.named[color]];

function spark(color: string, size: number, at: V3, life: number, { grow = 1, vel = null, fall = 0 }: { grow?: number; vel?: V3 | null; fall?: number } = {}) {
  const o = new Node(), glow = glowMat(color);
  o.position.set(...at); o.scale.setScalar(size);
  stage.spawn(o, WORLD);
  sprites.add(o, glow);
  fx.push({ o, draws: [], born: performance.now(), life, size, grow, vel, fall, spin: null, glow });
}
function chunks(mat: Mat, at: V3, n: number, speed: number, size: number, geo: Geo = shard) {
  for (let i = 0; i < n; i++) {
    const o = new Node(), scale = size * (0.6 + rnd() * 0.6);
    o.position.set(...at); o.scale.setScalar(scale);
    o.draws.push({ geo, mat, model: o.matrixWorld, cast: true, receive: true });
    const a = rnd() * Math.PI * 2;
    fx.push({ o, draws: stage.spawn(o, WORLD), born: performance.now(), life: 900, size: scale, grow: 1, vel: [Math.cos(a) * speed, speed * (1 + rnd()), Math.sin(a) * speed], fall: 14, spin: [rnd() * 8, rnd() * 8], glow: null });
  }
}
function tickFx(now: number, dt: number) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i], k = (now - f.born) / f.life, { o } = f;
    if (k >= 1) { stage.despawn(o, f.draws); sprites.remove(o); fx.splice(i, 1); continue; }
    if (f.vel) { f.vel[1] -= f.fall * dt; o.position.set(o.position.x + f.vel[0] * dt, o.position.y + f.vel[1] * dt, o.position.z + f.vel[2] * dt); }
    if (f.spin) { o.rotation.x += f.spin[0] * dt; o.rotation.y += f.spin[1] * dt; }
    if (f.glow) { o.scale.setScalar(f.size * mix(1, f.grow, k)); f.glow.opacity = 1 - k; } else o.scale.setScalar(f.size * (1 - k * k));
  }
}

// ---------- 出招與命中 ----------
// target 是已存檔的答案。shown 控制模型，命中後稍留幾幀再讓怪物解體。
interface Shot { foe: Foe; s: QuestView; correct: boolean; heavy: boolean; side: number; contact: number; landed: boolean; point: V3 | null }
let target: QuestView, shown: QuestView, applied: QuestView | null = null, shot: Shot | null = null, winAt: number | null = null, side = 1;
/** 最後收到的那份狀態、那次換景的編號 */
let stateSeq = 0, showSeq = 0;
const contact = (animated: boolean) => stage.shell.ctx.postMessage({ type: "contact", animated, seq: stateSeq });

function aimPoint({ foe, s }: Shot): V3 | null {
  if (!foe.body) return null;
  if (!foe.boss) { const [x, y, z] = worldOf(foe.body.model); return [x, y + foe.station.height * 0.5, z]; }
  if (s.shield) return worldOf(bossJoint(`shield${Math.min(SHIELD, s.hp + s.feedback!.damage) - 1}`));
  return worldOf(bossJoint("core"));
}

function setState(next: QuestView) {
  dirty = true;
  const prev = target;
  target = next;
  if (next.feedback && !prev.feedback) snapUntil = 0;
  if (next.monsters !== prev.monsters) {
    shot = null; shown = next; applied = null;
    if (next.feedback) contact(false);
    return;
  }
  if (!next.feedback || prev.feedback) {
    if (next.stage !== prev.stage || !next.feedback) shot = null;
    shown = next;
    return;
  }
  if (stage.still) { shown = next; contact(false); return; }
  const foe = foeAt(next), { correct } = next.feedback;
  const heavy = correct ? TIER[next.weapon!] === "heavy" : foe.boss;
  const now = performance.now();
  if (correct && !heavy) side *= -1;
  shot = { foe, s: next, correct, heavy, side, contact: now + contactTime(next.weapon!, correct, foe.boss), landed: false, point: null };
  if (!correct) foe.attackAt = now;
}

function tickCombat(now: number) {
  if (!shot) return;
  const { foe, correct, heavy } = shot, age = now - shot.contact;
  if (age >= 0 && !shot.landed) {
    shot.landed = true;
    if (correct) {
      foe.hitAt = now; foe.heavy = heavy; foe.side = side;
      shot.point = aimPoint(shot);
    }
    contact(true);
  }
  if (age >= (correct ? (heavy ? 205 : 150) : 0)) shown = target;
  if (age > 485) shot = null;
}

/**
 * 把 shown 套到畫面上。往「打掉」的方向變要播動畫；往回變與第一次（重新整理）直接擺好。
 * 場景還沒到齊時每一格都當第一次，到了的那幾隻先擺好。
 */
function apply() {
  const s = shown;
  if (applied === s) return;
  const first = applied === null, quiet = first || stage.still, encounters = lineup(s.monsters);
  for (const f of foes) {
    const i = encounters.findIndex(({ key }) => key === f.key);
    // 未選的關卡維持原來的地景，不會突然少了山門
    const alive = i < 0 || i > s.stage || (i === s.stage && s.hp > 0);
    if (f.body) f.body.model.visible = alive;
    if (alive === f.visible) continue;
    f.visible = alive;
    if (!alive && !quiet && f.body) {
      const { x, y, z } = f.body.holder.position, at: V3 = [x, y + f.station.height * 0.5, z];
      chunks(toon(MONSTERS.find((m) => m.key === f.key)!.color), at, 12, 3.2, 0.2);
      spark("#fff3cb", 1.45, at, 230, { grow: 1.7 });
    }
  }
  if (boss.body) {
    const left = s.stage >= s.monsters && s.shield ? s.hp : 0;
    for (let i = 0; i < 3; i++) {
      const c = bossJoint(`shield${i}`), on = i < left;
      if (on === c.visible) continue;
      c.visible = on;
      if (!on && !quiet && s.stage >= s.monsters) {
        const at = worldOf(c);
        chunks(ice, at, 9, 3.2, 0.23, crystalShard);
        chunks(toon("#af8d70"), at, 6, 2.7, 0.28);
        chunks(toon("#cfb294"), at, 4, 3.5, 0.17);
        spark(COLOR.shield, 2.8, at, 460, { grow: 2.4 });
      }
    }
    const plate = bossJoint("plate"), plated = s.stage < s.monsters || left > 0;
    if (plate.visible !== plated) {
      plate.visible = plated;
      if (!plated && !quiet) {
        // 左右兩半沿中央的縫向外剝落，命中當下就看得見核心
        const facing = boss.body.holder.rotation.y;
        plate.children.forEach((panel, i) => {
          const sign = i ? 1 : -1, fall = panel.clone();
          worldOf(panel);
          place(fall, panel.matrixWorld);
          const vel = rotate([sign * 5.7, 1.7, 3.5], [0, Math.sin(facing / 2), 0, Math.cos(facing / 2)]);
          fx.push({ o: fall, draws: stage.spawn(fall, WORLD), born: performance.now(), life: 950, size: 1, grow: 1, vel, fall: 17, spin: [2, sign * 4], glow: null });
        });
        spark(COLOR.core, 3.2, worldOf(bossJoint("core")), 510, { grow: 1.7 });
      }
    }
    const won = s.result === "win";
    if (won && !crumble) startCrumble(quiet, first);
    if (!won && crumble) endCrumble();
    if (won && winAt === null) winAt = quiet ? performance.now() - 6000 : performance.now();
    if (!won) winAt = null;
  }
  const open = s.stage >= s.monsters;
  if (open !== chest.open) { chest.open = open; chest.openAt = open && !quiet ? performance.now() : -1e9; }
  if (!first || stage.loaded) applied = s;
}

/** 把節點擺成世界矩陣 m 的位置、旋轉、縮放 */
function place(o: Node, m: ArrayLike<number>) {
  const { p, q, s } = decompose(m);
  o.position.set(...p); o.rotation.set(...eulerFromQuat(q as Q)); o.scale.set(...s);
  return s;
}

// ---------- 崩塌：石像的每一塊往外飛、邊滾邊縮成一小堆碎石；胸口的核心升空、轉快、炸成光點 ----------
interface Piece { o: Node; draws: Draw[]; base: V3; half: number; vel: V3; spin: V3; rest: boolean; landed: boolean; age: number }
let crumble: { parts: Piece[]; at: number; core: { from: V3; gem: Node; draws: Draw[]; glow: Node; burst: boolean } | null } | null = null;
let coreGlow: BasicMat | null = null;

/** 重新整理回到勝利畫面（first）時，three.js 版崩塌那一刻 holder 的世界矩陣還沒算過，碎石從世界原點散開、落在鏡頭後面；照樣算才會一樣 */
function startCrumble(instant: boolean, first: boolean) {
  const { model, holder } = boss.body!, core = bossJoint("core"), parts: Piece[] = [];
  holder.updateWorld(WORLD);
  const real = holder.matrixWorld.slice();
  if (first) { holder.matrixWorld.set(WORLD); model.updateWorld(null, true); }
  const visit = (n: Node) => {
    if (!n.visible) return;
    if (isMesh(n) && n.parent !== core) parts.push(pieceOf(n));
    n.children.forEach(visit);
  };
  visit(model);
  if (first) { holder.matrixWorld.set(real); model.updateWorld(null, true); }
  model.visible = false; boss.visible = false;
  crumble = { parts, at: performance.now(), core: null };
  if (instant) { for (let i = 0; i < 300; i++) stepCrumble(1 / 60, true); return; }
  const from = worldOf(core), gem = core.clone(), glow = gem.getObjectByName("coreGlow")!;
  gem.position.set(...from);
  crumble.core = { from, gem, glow, draws: stage.spawn(gem, WORLD), burst: false };
  sprites.add(glow, coreGlow!);
}
/** 每一塊以自己的中心重新定位，落地判斷才準 */
function pieceOf(n: Node): Piece {
  const d = n.draws[0], { min, max } = d.geo, c = min.map((v, i) => (v + max[i]) / 2) as V3;
  const o = new Node(), inner = new Node(), base = place(o, n.matrixWorld);
  o.position.set(...transform(n.matrixWorld, c));
  inner.position.set(-c[0], -c[1], -c[2]);
  inner.draws.push({ ...d, model: inner.matrixWorld, cast: true, receive: true });
  o.add(inner);
  let x = o.position.x - summit[0], z = o.position.z - summit[2];
  if (x * x + z * z < 0.01) { x = rnd() - 0.5; z = 1; }
  const l = Math.hypot(x, z); x /= l; z /= l;
  return {
    o, base, half: Math.min(...base.map((s, i) => (max[i] - min[i]) * s)) / 2,
    vel: [x * (2 + rnd() * 2.5), 3 + rnd() * 3, z * (2 + rnd() * 2.5) - 0.8], spin: [(rnd() - 0.5) * 7, (rnd() - 0.5) * 4, (rnd() - 0.5) * 7],
    rest: false, landed: false, age: 0, draws: stage.spawn(o, WORLD),
  };
}
function stepCrumble(dt: number, quiet = false) {
  const floor = summit[1];
  for (const p of crumble!.parts) {
    p.age += dt;
    // 一路縮成原本的一半，最後是一小堆碎石
    const size = mix(1, 0.5, clamp(p.age / 1.6)), { position, rotation } = p.o;
    p.o.scale.set(p.base[0] * size, p.base[1] * size, p.base[2] * size);
    if (p.rest) continue;
    p.vel[1] -= 16 * dt;
    position.set(position.x + p.vel[0] * dt, position.y + p.vel[1] * dt, position.z + p.vel[2] * dt);
    rotation.set(rotation.x + p.spin[0] * dt, rotation.y + p.spin[1] * dt, rotation.z + p.spin[2] * dt);
    const bottom = floor + p.half * size;
    if (position.y < bottom) {
      if (!p.landed && !quiet && !stage.still) spark("#e6d8b8", 1.6 + p.half, [position.x, floor + 0.2, position.z], 600, { grow: 2 });
      p.landed = true;
      position.y = bottom; p.vel[1] *= -0.25; p.vel[0] *= 0.55; p.vel[2] *= 0.55;
      p.spin = p.spin.map((v) => v * 0.4) as V3;
      if (Math.abs(p.vel[1]) < 0.8) p.rest = true;
    }
  }
}
function dropGem() {
  const c = crumble!.core!;
  stage.despawn(c.gem, c.draws);
  sprites.remove(c.glow);
}
function tickCrumble(now: number, dt: number) {
  if (!crumble) return;
  stepCrumble(dt);
  const c = crumble.core;
  if (!c || c.burst) return;
  const k = (now - crumble.at) / 1000;
  if (k < 1.7) {
    c.gem.position.set(c.from[0], c.from[1] + (1 - (1 - clamp(k / 1.7)) ** 3) * 3.6, c.from[2]);
    turnCore(c.gem, (c.gem.userData.turn as number) + dt * (2 + k * 9));
    c.gem.scale.setScalar(1 + 0.25 * k);
    if (rnd() < 0.5) spark(COLOR.core, 0.5, c.gem.position.toArray(), 500, { vel: [(rnd() - 0.5) * 2, -0.5, (rnd() - 0.5) * 2], grow: 0.2 });
    return;
  }
  c.burst = true;
  const at = c.gem.position.toArray();
  dropGem();
  spark("#ffffff", 4, at, 600, { grow: 3 }); spark(COLOR.core, 6, at, 900, { grow: 2.5 });
  for (let i = 0; i < 30; i++) {
    const a = rnd() * Math.PI * 2, e = (rnd() - 0.3) * Math.PI;
    spark(COLOR.core, 0.55, at, 1500, { vel: [Math.cos(a) * Math.cos(e) * 6, Math.sin(e) * 6, Math.sin(a) * Math.cos(e) * 6], fall: 3, grow: 0.3 });
  }
}
function endCrumble() {
  for (const p of crumble!.parts) stage.despawn(p.o, p.draws);
  if (crumble!.core && !crumble!.core.burst) dropGem();
  crumble = null; boss.visible = true; boss.body!.model.visible = true;
}

// ---------- 換景（engine.js 的 show） ----------
let view: FirstView["view"] = "tour", trip: (Trip & { foe: Foe }) | null = null, elapsed = 0, arriving = false, returning: Returning | null = null, dirty = true;
/** 剛載入：真的留白與畫布大小晚一點才到，鏡頭先直接就位；開始玩了就照常慢慢跟 */
let snapUntil = 0;
function show(next: FirstView["view"], approaching: boolean) {
  if (approaching) snapUntil = 0;
  dirty = true;
  if (view === next && trip && !approaching && !arriving && trip.foe === foeAt(target)) return;
  const previous = view === "game" && trip && approaching && trip.foe !== foeAt(target) && target.stage > 0 ? camera.heading() : null;
  // 隨時按開始都從眼前這一幀接回步道。回程時間獨立於走路，不會縮短第一段
  returning = null;
  if (view === "ready" && next === "game" && approaching && !stage.still && stage.viewport.current && trip) {
    const eye = trip.path.getPoint(0), distance = Math.hypot(camera.pos[0] - eye.x, camera.pos[2] - eye.y);
    returning = camera.snapshot(1550 + distance * 33);
  }
  if (next === "ready") camera.rewind();
  view = next;
  const foe = foeAt(target);
  trip = view !== "tour" ? { foe, station: foe.station, boss: foe.boss, key: foe.key, ...route(foe.key, target.monsters === 3), previous } : null;
  arriving = !!trip && approaching;
  elapsed = view === "ready" || (arriving && !stage.still) ? -(returning?.duration ?? 0) : Infinity;
}

// ---------- 每一格的動作 ----------
const streaks: Node[] = [], smoke: Node[] = [], flockDraws: Draw[] = [];
let flock: ReturnType<typeof createFolk> | null = null;
const chest = { lid: null as Node | null, heart: null as Node | null, glow: null as BasicMat | null, open: false, openAt: -1e9 };
let strikes: { root: Node; pose: (s: Strike) => void } | null = null;

function animate(now: number, t: number, dt: number) {
  const s = shown, still = stage.still;
  if (streaks.length === 12) flow(streaks, t);
  if (smoke.length === 3) puff(smoke, stage.file!.extra.chimney, t);
  flock?.tick(t, dt, stage.file!.extra.chimney);
  if (view === "game") elapsed += dt * 1000;
  if (elapsed >= 0) returning = null;
  const sinceJump = trip ? elapsed - trip.walk - 140 : 0;
  const jump = clamp(sinceJump / LEAP_MS), arc = 4 * jump * (1 - jump);
  const landing = clamp((sinceJump - LEAP_MS) / 210), bounce = Math.sin(landing * Math.PI) * (1 - landing);
  const rise = smooth(sinceJump / RISE_MS), here = foeAt(s);
  for (const f of cast) {
    if (!f.visible || !f.body) continue;
    const active = view === "game" && here === f, { holder, model: m, pose, mats } = f.body;
    const wake = !active ? 0 : f.boss ? rise : smooth(jump * 1.65);
    const leap = active && !f.boss ? arc : 0, squash = active && !f.boss ? bounce : 0;
    const age = now - f.hitAt, hold = f.heavy ? 94 : 57;
    const hit = clamp((age - hold) / (f.heavy ? 370 : 290));
    const recoil = smooth(hit / 0.25) * (1 - smooth((hit - 0.25) / 0.75));
    const flash = active ? (f.boss ? 0.52 : 0.86) * (1 - smooth((age - hold * 0.55) / 95)) : 0;
    for (const mat of mats) mat.flash = flash;
    if (active && age < hold) continue;
    const atk = still ? 1 : clamp((now - f.attackAt) / (f.boss ? 1000 : 750));
    // 反擊先重心後移，再迅速前撲。巨人先舉拳、砸地後才回正
    const pull = smooth(atk / 0.25) * (1 - smooth((atk - 0.25) / 0.16));
    const strike = f.boss
      ? smooth(atk / 0.42) * (1 - smooth((atk - 0.44) / 0.16))
      : smooth((atk - 0.24) / 0.19) * (1 - smooth((atk - 0.48) / 0.52));
    // 離開偽裝處時就展開肢體，拋物線落地後壓低身體再回彈
    const k = active ? jump : 0;
    holder.position.set(mix(f.hide[0], f.at[0], k), mix(f.hide[1], f.at[1], k) + leap * Math.min(1.22, f.station.height * 0.42), mix(f.hide[2], f.at[2], k));
    holder.rotation.y = mix(f.boss ? 0.38 : 0, trip?.az ?? 0, wake);
    holder.scale.set(1 + squash * 0.09, 1 - squash * 0.21, 1 + squash * 0.09);
    const push = f.boss ? 0.24 : f.heavy ? 0.61 : 0.35;
    m.position.set(0, f.boss ? 0 : 0.28 * strike - 0.09 * pull + 0.11 * recoil, -push * recoil + (f.boss ? 0 : 1.05 * strike - 0.21 * pull));
    m.rotation.x = -0.29 * push * recoil - leap * 0.14 + (f.boss ? 0 : 0.1 * pull);
    m.rotation.z = f.boss ? 0 : f.side * recoil * (f.heavy ? 0.09 : 0.17);
    pose(wake, t + f.phase, strike);
    if (f.boss && atk > 0.61 && !f.slammed && atk < 1) {
      f.slammed = true;
      holder.updateWorld(WORLD);
      chunks(toon("#c9b791"), transform(holder.matrixWorld, [4.4, 0.5, 3.1]), 10, 2.6, 0.27);
    }
    if (atk >= 1) f.slammed = false;
  }
  if (arriving && sinceJump >= (here.boss ? RISE_MS : LEAP_MS)) {
    arriving = false;
    if (!still && !here.boss) chunks(toon("#e8bd84"), [here.at[0], here.at[1] + 0.08, here.at[2]], 9, 1.95, 0.084);
    stage.shell.ctx.postMessage({ type: "arrival", seq: showSeq });
  }
  if (coreGlow) coreGlow.opacity = 0.65 + 0.16 * Math.sin(t * 4);
  if (chest.lid) chest.glow!.opacity = chestPose(chest.lid, chest.heart!, chest.open, now - chest.openAt);
}

/** 招式擺在實際被打中的怪物、護盾或核心上，正對鏡頭；要等鏡頭算好才擺 */
function paint(now: number) {
  if (!strikes) return;
  const { root, pose } = strikes, height = stage.viewport.current!.height;
  const point = shot && (shot.correct
    ? shot.point ?? aimPoint(shot)
    : transform(camera.unproject(), [0, (stage.insets.bottom - stage.insets.top) / height, 0.85]));
  root.visible = !!point;
  if (shot && point) {
    root.position.set(...point);
    root.setQuaternion(camera.q);
    root.scale.setScalar(Math.hypot(...point.map((v, i) => v - camera.pos[i])) * (shot.foe.boss ? 0.26 : 0.34));
    pose({ weapon: shot.correct && shot.s.weapon!, ms: now - shot.contact, heavy: shot.heavy, side: shot.side });
  }
  root.updateWorld(WORLD);
}

// ---------- 舞台 ----------
type Message = { type: "state"; state: QuestView; seq: number } | { type: "show"; view: FirstView["view"]; approaching: boolean; seq: number };
const stage = runStage<QuestFile>({
  haze: true,
  bakeShadow: true,
  batch: true,
  roles: {
    foe({ node: holder, draws, i }) {
      const f = cast[i], model = holder.getObjectByName("model")!, joints = jointsOf(model);
      f.body = { holder, model, joints, pose: poses[f.key](joints), mats: [...new Set(draws.map((d) => d.mat as ToonMat))] };
      if (f.boss) {
        coreGlow = glowMat("#ff7224", 0.55, { blend: "add" });
        sprites.add(joints("coreGlow"), coreGlow);
      }
      dirty = true;
    },
    chest({ node }) {
      chest.lid = node.getObjectByName("lid")!; chest.heart = node.getObjectByName("heart")!;
      sprites.add(chest.heart, (chest.glow = glowMat("#ff6b6b", 0)));
    },
    combat({ node: root, draws }) {
      // 每一片的透明度、顏色各自變：材質不共用。刀光只畫其中一段，形狀在這裡做（場景檔會重排三角形）
      // 全部畫在正對鏡頭的同一個平面上，three.js 比深度是平手，照建立的順序疊；這裡的引擎比的是離鏡頭的距離，所以把順序寫進 order
      draws.forEach((d, i) => { d.mat = { ...(d.mat as BasicMat) }; d.order = (d.order ?? 0) + i * 1e-4; });
      BLADES.forEach(([width, bend], i) => { const { pos, index } = bladeShape(width, bend), d = root.getObjectByName(`cut${i}`)!.draws[0]; d.geo = shapeOf(pos, index); d.bounds = undefined; });
      const halo = glowMat("#ff8738", 0.76, { noDepth: true }), flash = glowMat("#fffce0", 1, { noDepth: true });
      sprites.add(root.getObjectByName("halo")!, halo, 2);
      sprites.add(root.getObjectByName("flash")!, flash, 8);
      const matOf = (o: Node) => (o.name === "flash" ? flash : (o.draws[0].mat as BasicMat));
      strikes = {
        root,
        pose: strikePose(jointsOf(root), {
          fade(o, opacity) { matOf(o).opacity = opacity; },
          tint(o, color) { matOf(o).color = linear(color); },
          sweep(o, start, count) { o.draws[0].range = { start: 6 * start, count: 6 * count }; },
        }),
      };
    },
    streak({ node, i }) { streaks[i] = node; },
    smoke({ node, i }) { smoke[i] = node; },
    flock({ draws, i }, file) {
      flockDraws[i] = draws[0];
      const { joints, sets, actors } = file.extra.flock;
      if (flockDraws.filter(Boolean).length < sets.length) return "hidden";
      flock = createFolk(
        { parent: Array.from(WORLD), joints, actors, end: 0, sets: sets.map((list, k) => ({ geo: flockDraws[k].geo, m: k, cast: true, colors: k, joints: list })) },
        flockDraws.map((d) => d.mat), (geo) => geo, (k) => flockDraws[k].instances!.colors!,
      );
      const crowd = new Node();
      crowd.draws.push(...flock.draws);
      stage.spawn(crowd, WORLD);
      return "hidden";
    },
  },
  init(m) {
    const first = m.first as FirstView;
    target = shown = first.state;
    snapUntil = performance.now() + 400;
    show(first.view, false);
  },
  step(t, dt, now) {
    if (stage.still && !dirty) return;
    tickCombat(now);
    apply();
    animate(now, stage.still ? 0 : t, dt);
    tickCrumble(now, dt);
    tickFx(now, dt);
    dirty = !stage.loaded;
    stage.moved();
  },
  camera(_t, dt, r: Renderer) {
    const { width, height } = stage.viewport.current!, now = performance.now();
    camera.aim(dt, now, width, height, stage.insets, { view, trip, elapsed, returning, shot: shot && { ...shot, weapon: shot.s.weapon }, winAt, still: stage.still, jump: stage.settling || now < snapUntil });
    r.setCamera(camera.world, camera.proj);
    r.setFocus(camera.focus);
    paint(now);
    sprites.face(camera.world);
  },
  message(raw) {
    const data = raw as unknown as Message;
    if (data.type === "state") { stateSeq = data.seq; setState(data.state); }
    else if (data.type === "show") { showSeq = data.seq; show(data.view, data.approaching); }
  },
});
