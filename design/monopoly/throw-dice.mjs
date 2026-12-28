// 烘大富翁的擲骰動作：用剛體模擬亂丟很多次，挑出彼此差最多的幾種。做法見 README.md。
// 用法：node throw-dice.mjs <裝了 @dimforge/rapier3d-compat 的資料夾>
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const need = createRequire(pathToFileURL(resolve(process.argv[2] ?? ".", "x.js")));
const RAPIER = need("@dimforge/rapier3d-compat");
await RAPIER.init();
const OUT = new URL("../../public/3d_model/monopoly-dice-throws.json", import.meta.url);
const FPS = 60, SUB = 4, G = 80, PAIRS = 10, SOLOS = 8;

let seed = 20261225;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const between = (a, b) => a + (b - a) * rnd(), sign = () => (rnd() < 0.5 ? -1 : 1);

/** 丟一次：回傳每顆每格的位置與方向、第一次碰桌子的格，或 null（不好看的） */
function toss(count) {
  const world = new RAPIER.World({ x: 0, y: -G, z: 0 });
  world.timestep = 1 / (FPS * SUB);
  const table = world.createCollider(RAPIER.ColliderDesc.cuboid(50, 1, 50).setTranslation(0, -1, 0).setRestitution(0.4).setFriction(0.6));
  const lean = between(-1.6, 1.6);
  const dice = Array.from({ length: count }, (_, i) => {
    const side = count === 1 ? 0 : i ? 1 : -1, x = side * 1.35, z = between(-0.3, 0.3), yaw = between(-0.8, 0.8);
    const peak = between(4, 6.2), rise = Math.sqrt((2 * peak) / G), air = rise * 2;
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, 0.5, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
      .setLinvel(lean / air + between(-1.8, 1.8), G * rise, between(-1.6, 1.6)).setAngvel({ x: sign() * between(4, 17), y: between(-7, 7), z: sign() * between(4, 17) }).setCcdEnabled(true));
    const collider = world.createCollider(RAPIER.ColliderDesc.roundCuboid(0.43, 0.43, 0.43, 0.07).setRestitution(0.45).setFriction(0.55), body);
    return { body, collider, track: [], hit: 0, peak: 0, knocks: 0, touching: true };
  });
  let still = 0, clash = false;
  for (let frame = 0; frame < 150 && still < 5; frame += 1) {
    let moving = false;
    for (const d of dice) {
      const p = d.body.translation(), q = d.body.rotation(), v = d.body.linvel(), w = d.body.angvel();
      d.track.push([p.x, p.y, p.z, q.x, q.y, q.z, q.w]);
      d.peak = Math.max(d.peak, p.y);
      if (Math.hypot(v.x, v.y, v.z) > 0.12 || Math.hypot(w.x, w.y, w.z) > 0.12) moving = true;
    }
    still = moving ? 0 : still + 1;
    for (let s = 0; s < SUB; s += 1) {
      world.step();
      for (const d of dice) {
        let on = false;
        world.contactPair(d.collider, table, (m) => { if (m.numContacts() && m.contactDist(0) < 0.01) on = true; });
        if (on && !d.touching) { d.knocks += 1; if (!d.hit && frame > 10) d.hit = frame + (s + 1) / SUB; }
        d.touching = on;
      }
      if (count > 1) world.contactPair(dice[0].collider, dice[1].collider, (m) => { if (m.numContacts() && m.contactDist(0) < 0.01) clash = true; });
    }
  }
  const frames = dice[0].track.length;
  world.free();
  if (still < 5 || frames < 72 || frames > 110) return null;
  for (const d of dice) {
    const [x, y, z, qx, , qz] = d.track.at(-1);
    // 平躺在桌上，不是靠著另一顆
    const up = [[2 * (d.track.at(-1)[3] * d.track.at(-1)[4] + d.track.at(-1)[5] * d.track.at(-1)[6])], [1 - 2 * (qx * qx + qz * qz)], [2 * (d.track.at(-1)[4] * d.track.at(-1)[5] - d.track.at(-1)[3] * d.track.at(-1)[6])]].map(([v]) => Math.abs(v));
    if (Math.max(...up) < 0.9995 || Math.abs(y - 0.5) > 0.01) return null;
    if (Math.abs(z) > 1.1 || Math.abs(x) > (count === 1 ? 1.1 : 3.2)) return null;
    // 一路都要在鏡頭裡
    if (d.track.some(([a, , c]) => Math.abs(a) > (count === 1 ? 1.7 : 3.7) || Math.abs(c) > 1.8)) return null;
    // 落地後還要滾：至少翻四分之一圈、碰桌子三下
    const from = d.track[Math.ceil(d.hit)], to = d.track.at(-1), turn = 2 * Math.acos(Math.min(1, Math.abs(from.slice(3).reduce((s, v, i) => s + v * to[i + 3], 0))));
    if (!d.hit || d.knocks < 3 || turn < 1.2) return null;
  }
  if (count > 1) {
    const [a, b] = dice.map((d) => d.track.at(-1));
    if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 1.7) return null;
  }
  const trait = dice.flatMap((d) => { const a = d.track[Math.round(d.hit)], b = d.track.at(-1); return [d.peak / 0.9, d.hit / 5, (b[0] - a[0]) / 0.5, (b[2] - a[2]) / 0.5, b[0] / 0.6, b[2] / 0.4, d.knocks / 2]; });
  return { tracks: dice.map((d) => d.track), hit: Math.min(...dice.map((d) => d.hit)), peak: dice.map((d) => d.peak), clash, trait: [...trait, frames / 9, clash ? 3 : 0] };
}
/** 每次挑離已經挑到的最遠的那個 */
function pick(pool, count) {
  const chosen = [pool[0]], apart = (a, b) => Math.hypot(...a.trait.map((v, i) => v - b.trait[i]));
  while (chosen.length < count) chosen.push(pool.reduce((best, one) => { const d = Math.min(...chosen.map((c) => apart(one, c))); return d > best.d ? { one, d } : best; }, { d: -1 }).one);
  return chosen;
}
const collect = (count, want) => { const pool = []; let tries = 0; while (pool.length < want && tries < 60000) { tries += 1; const one = toss(count); if (one) pool.push(one); } console.log(`${count} 顆：丟 ${tries} 次，留 ${pool.length}`); return pool; };
const pack = ({ tracks, hit }) => ({ hit: Math.round((hit / FPS) * 1000), tracks: tracks.map((t) => t.map((f) => f.map((v) => Math.round(v * 1e3) / 1e3))) });
const solo = pick(collect(1, 120), SOLOS), pair = pick(collect(2, 70), PAIRS);
for (const t of [...solo, ...pair]) console.log("最高", t.peak.map((v) => v.toFixed(1)).join(" / "), "落地", (t.hit / FPS).toFixed(2), "停住", (t.tracks[0].length / FPS).toFixed(2), t.clash ? "互撞" : "");
writeFileSync(OUT, JSON.stringify({ fps: FPS, throws: { 1: solo.map(pack), 2: pair.map(pack) } }));
