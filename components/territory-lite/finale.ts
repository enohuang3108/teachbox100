// 領地戰決勝：照 components/territory/finale.js 逐段搬過來（鏡頭、時間軸、塵土都一樣），形狀與材質由場景檔帶來、重複使用。
import { TILE_Y } from "@/components/territory/layout";
import type { M4, V3 } from "@/lib/gl/math";
import type { Node } from "@/lib/gl/node";
import type { Orbit } from "@/lib/gl/orbit";
import { quatAxisAngle, quatFromMatrix, quatFromUnitVectors, rotate } from "@/lib/gl/quat";
import type { BasicMat, Draw, Mat } from "@/lib/gl/renderer";
import type { Tile } from "./worker";

const DEG = Math.PI / 180, TURN = Math.PI * 2;
/** 切到天空、閃光、板子從遠處出來、切到後面追、落地（秒），落地後多久交給結果畫面 */
const LOOK = 0.35, GLINT = 1, OUT = 1.9, CHASE = 2.95, HIT = 4.1, AFTER = 3.8;
/** 下墜的音檔 3.2 秒，結尾對上落地 */
const CAST = HIT - 3.2;
const GRAVITY = 30, NEAR = 0.2;

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
const add = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const lerp = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
/** 網頁色碼換成線性顏色（材質與塵土的顏色都是線性的） */
const linear = (hex: string): V3 => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as V3;
const CREAM = linear("#fffdf5"), DUST = [CREAM, linear("#e8dcc4"), linear("#d9c6a4")], SOIL = ["#b48a62", "#8f6a48", "#c49a70"].map(linear), WHITE: V3 = [1, 1, 1];

export interface FinaleParts { root: Node; clouds: { node: Node; at: V3 }[]; star: Node; comet: Node; drop: Node; puffs: Draw; waves: Node[] }
export interface FinaleOptions {
  tiles: Tile[];
  towers: Node[];
  /** 砸下來的是哪一塊 */
  target: number;
  /** 最後要框進畫面的寬度 */
  span: number;
  /** 換成現在主人的顏色 */
  dye: (tile: Tile) => void;
  /** 贏家的土地材質 */
  mat: Mat;
  color: { main: V3; light: V3 };
  /** 通知頁面：開始播下墜的聲音、閃光、落地、演完 */
  say: (event: "cast" | "glint" | "impact" | "done") => void;
}
type Shot = Omit<Orbit, "ox" | "oy"> & { cut: number; roll: number; rate: number };
export interface Finale {
  /** 畫面晃動的量，0 是不晃 */
  readonly shake: number;
  /** null 是沿用遊戲中的鏡頭；wide：直拿的螢幕退遠幾倍 */
  pose(wide: number): Shot | null;
  /** eye 是鏡頭的世界矩陣，閃光要正對它 */
  tick(real: number, eye: M4): void;
  dispose(): void;
}

export function createFinale({ root, clouds, star, comet, drop, puffs, waves: rings }: FinaleParts, { tiles, towers, target, span, dye, mat, color, say }: FinaleOptions): Finale {
  const rest = TILE_Y, hero = tiles[target], to: V3 = [hero.home[0], rest, hero.home[1]], side = to[0] < 0 ? -1 : 1;
  const stand: V3 = [to[0] + side * 6, 3, to[2] + 26], sky = add(to, [-side * 24, 62, -8]);
  /** 板子從閃光正後方很遠的地方來：一開始只是一個點，靠近才變大 */
  const far = lerp(stand, sky, 3.5);
  const glow = (n: Node) => n.draws[0].mat as BasicMat;

  // ---------- 擺好上一場留下來的零件 ----------
  root.visible = true;
  for (const { node, at } of clouds) node.position.set(to[0] + side * at[0], at[1], to[2] + at[2]);
  star.position.set(...sky); star.visible = false;
  const [halo, loop, beam, spark] = star.children;
  glow(halo).color = color.light; glow(loop).color = color.main; glow(beam).color = color.main;
  drop.draws[0].mat = mat; drop.visible = false;
  comet.visible = false; comet.setQuaternion(quatFromUnitVectors([0, 1, 0], unit(add(far, to, -1))));
  glow(comet.children[0]).color = color.main; glow(comet.children[1]).color = color.light;
  for (const r of rings) r.visible = false;

  // ---------- 塵土：一次繪製，活著的排在前面 ----------
  const inst = puffs.instances!, total = inst.matrices.length / 16;
  const live = Array.from({ length: total }, () => ({ left: 0, life: 1, size: 0, weight: 0, p: [0, 0, 0] as V3, v: [0, 0, 0] as V3, color: WHITE }));
  let next = 0;
  inst.count = 0;
  const puff = (p: V3, v: V3, size: number, life: number, tint: V3, weight = 0) => { next = (next + 1) % total; live[next] = { left: life, life, size, weight, p: [...p], v: [...v], color: tint }; };
  function drift(dt: number) {
    let n = 0;
    for (const o of live) {
      if (o.left <= 0) continue;
      o.left -= dt; o.v[1] -= o.weight * dt; o.p = add(o.p, o.v, dt);
      const slow = Math.exp(-dt * (o.weight ? 0.3 : 2.4)); o.v = [o.v[0] * slow, o.v[1] * slow, o.v[2] * slow];
      if (o.p[1] < 0.2) { o.p[1] = 0.2; o.v = [o.v[0] * 0.3, o.v[1] * 0.3, o.v[2] * 0.3]; }
      if (o.left <= 0) continue;
      const s = o.size * Math.min(1, (o.left / o.life) * 1.8);
      inst.matrices.set([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, ...o.p, 1], n * 16); inst.colors!.set(o.color, n * 3);
      n++;
    }
    inst.count = n; puffs.dirty = true;
  }

  // ---------- 衝擊波 ----------
  let waves: { t: number; dur: number; size: number; node: Node }[] = [];
  function wave(i: number, tint: V3, size: number, dur: number, delay: number) {
    const node = rings[i]; node.position.set(to[0], rest + 0.3, to[2]); node.scale.setScalar(1); glow(node).color = tint; glow(node).opacity = 0; node.visible = true;
    waves.push({ t: -delay, dur, size, node });
  }

  // 其他土地照離爆點的遠近依序彈起來：越近彈越高、在空中越久，落地時剛好翻完一圈
  const jumps = tiles.filter((t) => t !== hero).map((tile) => {
    const x = tile.home[0] - hero.home[0], z = tile.home[1] - hero.home[1], away = Math.hypot(x, z), high = 2 + 4.6 * Math.exp(-away / 9);
    return { tile, at: away * 0.04, air: Math.sqrt((8 * high) / GRAVITY), high, axis: unit([z, 0, -x]), landed: false };
  });

  function slam() {
    wave(0, CREAM, span * 0.95, 1.1, 0); wave(1, color.light, span * 0.7, 1, 0.1); wave(2, CREAM, span * 0.45, 0.8, 0.22);
    for (let i = 0; i < 120; i++) { const a = Math.random() * TURN, v = 5 + Math.random() * 9; puff([to[0] + Math.cos(a) * 1.2, rest, to[2] + Math.sin(a) * 1.2], [Math.cos(a) * v, 1 + Math.random() * 4, Math.sin(a) * v], 0.22 + Math.random() * 0.4, 0.7 + Math.random() * 0.8, pick(DUST)); }
    // 溝裡的土塊濺起來再掉回去
    for (let i = 0; i < 70; i++) { const a = Math.random() * TURN, v = 3 + Math.random() * 8; puff(to, [Math.cos(a) * v, 7 + Math.random() * 10, Math.sin(a) * v], 0.1 + Math.random() * 0.14, 1.2 + Math.random() * 0.6, pick(SOIL), GRAVITY * 0.8); }
    say("impact");
  }

  // ---------- 鏡頭：站在棋盤旁抬頭看天空 → 追在它後面俯衝 → 落地慢動作 → 繞著棋盤升起來 ----------
  function look(from: V3, f: V3) { const d = add(from, f, -1), l = Math.hypot(...d); return { f, az: Math.atan2(d[0], d[2]), el: Math.asin(d[1] / l), d: l }; }
  function pose(wide: number): Shot | null {
    if (t < LOOK) return null; // 還在正上方
    const at = drop.position.toArray();
    // cut 換號就是剪接，直接切過去；同一個 cut 裡才平滑移動
    if (t < CHASE) {
      const k = smooth((t - LOOK) / (GLINT - LOOK - 0.1));
      // 一開始看得到樹梢，再抬頭到閃光那裡；板子出來後跟著它
      return { cut: 1, ...look(stand, lerp([to[0] - side * 4, 16, to[2] - 20], lerp(sky, at, t < OUT ? 0 : 0.8 * smooth((t - OUT) / 0.5)), k)), roll: side * 0.06 * k, rate: 14 };
    }
    if (t < HIT) {
      const k = clamp((t - CHASE) / (HIT - CHASE)), dir = unit([-side * 0.5, mix(1.5, 0.55, smooth(k)), 1.1]), el = Math.asin(dir[1]);
      // 板子和它要砸的那一格一直同時在畫面裡，越近拉得越近
      const gap = Math.hypot(...add(at, to, -1)) * Math.cos(el);
      return { cut: 2, f: lerp(at, to, mix(0.45, 0.3, k)), az: Math.atan2(dir[0], dir[2]), el, d: Math.max(25 * wide, gap * 3.9 * Math.sqrt(wide)), roll: side * 0.1 * Math.sin(k * Math.PI), rate: 16 };
    }
    const u = t - HIT, k = smooth((u - 0.9) / 2.4);
    return {
      cut: 2, f: lerp([to[0] * 0.8, 2.2, to[2] * 0.8], [0, 0, 0], k), az: (side * mix(-38, 24, k) + side * Math.max(0, u - 3) * 2.2) * DEG,
      el: mix(23, 46, k) * DEG, d: mix(28 + u * 2, span * 2, k) * wide, roll: side * 0.05 * (1 - k), rate: mix(7, 4, k),
    };
  }

  let t = 0, acc = 0, shake = 0, slow = 0, cast = false, glint = false, hit = false, done = false;
  /** 落地前：閃光、板子衝下來 */
  function fall(dt: number, eye: M4) {
    if (!cast && t >= CAST) { cast = true; say("cast"); }
    clouds.forEach(({ node }, i) => { node.position.x += dt * side * (1 + i * 0.3); });
    if (t < GLINT) return;
    if (!glint) { glint = true; say("glint"); }
    // 閃光完全消失後，板子才從遠處出來
    drop.visible = comet.visible = t >= OUT;
    const b = clamp((t - GLINT) / 0.8), open = 1 - (1 - b) ** 4, fade = 1 - b * b;
    star.setQuaternion(quatFromMatrix(eye)); star.visible = b < 1;
    halo.scale.setScalar(4 + open * 15); glow(halo).opacity = 0.5 * fade; loop.scale.setScalar(2 + open * 30); glow(loop).opacity = 0.9 * (1 - b);
    beam.scale.set(6 + open * 22, 6 + open * 22, 1); beam.rotation.z = b * 0.5; glow(beam).opacity = fade; spark.scale.set(4 + open * 13, 4 + open * 13, 1); spark.rotation.z = b * 0.5; glow(spark).opacity = fade;
    // 抬頭看的那段等速靠近，越近看起來變大得越快；切到後面追之後越落越快，最後翻平
    const near = clamp((t - OUT) / (CHASE - OUT)), k = clamp((t - CHASE) / (HIT - CHASE)), flat = 1 - smooth(k);
    const left = k > 0 ? NEAR * (1 - 0.3 * k - 0.7 * k ** 3) : mix(1, NEAR, near), at = lerp(to, far, left);
    drop.position.set(...at); drop.rotation.set((flat + 1 - near) * TURN * 1.5, 0, (flat + 1 - near) * TURN * 0.5);
    drop.scale.setScalar(k > 0 ? mix(1.6, 1, k) : mix(0.6, 2, clamp(near * 3))); comet.position.set(...at); comet.scale.setScalar(drop.scale.x * 0.9);
    if (t >= OUT) for (acc += dt; acc > 0.02; acc -= 0.02) {
      const from = add(rotate([(Math.random() - 0.5) * 4, 4 + Math.random() * 6, (Math.random() - 0.5) * 4], comet.quaternion!), at);
      puff(from, [(Math.random() - 0.5) * 3, 3, (Math.random() - 0.5) * 3], (0.15 + Math.random() * 0.45) * comet.scale.x, 0.5 + Math.random() * 0.5, pick([color.main, color.light, WHITE]));
    }
    shake = Math.max(shake, k * k * 0.2);
    if (k === 1) { hit = true; slow = 0.95; shake = 1.5; drop.visible = comet.visible = star.visible = false; dye(hero); slam(); }
  }
  /** 落地後：土地彈起來翻一圈、塔震一下 */
  function ripple() {
    const u = t - HIT;
    // 砸進土裡一點再回彈
    hero.node.position.y = rest - 0.24 * Math.exp(-u * 7) * Math.cos(u * 22);
    for (const o of jumps) {
      const k = clamp((u - o.at) / o.air), after = u - o.at - o.air, n = o.tile.node, [x, z] = o.tile.home;
      if (k >= 0.25) dye(o.tile);
      n.setQuaternion(quatAxisAngle(o.axis, k < 1 ? k * TURN : 0));
      n.position.y = rest + (k < 1 ? 4 * o.high * k * (1 - k) : 0.3 * Math.exp(-after * 8) * Math.abs(Math.sin(after * 16)));
      if (k === 1 && !o.landed) {
        o.landed = true; shake = Math.max(shake, 0.16);
        for (let i = 0; i < 4; i++) { const a = Math.random() * TURN; puff([x + Math.cos(a), rest, z + Math.sin(a)], [Math.cos(a) * 3, 1, Math.sin(a) * 3], 0.14 + Math.random() * 0.16, 0.5, DUST[1]); }
      }
    }
    towers.forEach((o, i) => { const e = Math.exp(-u * 2.4); o.rotation.z = (i ? 1 : -1) * 0.13 * e * Math.sin(u * 13); o.position.y = 0.9 * e * Math.abs(Math.sin(u * 7)); });
    if (!done && u > AFTER) { done = true; say("done"); }
  }

  return {
    get shake() { return shake; },
    pose,
    tick(real, eye) {
      // 落地後放慢，土地停在半空中翻的樣子看得清楚
      const dt = real * (slow > 0 ? 0.35 : 1); slow = Math.max(0, slow - real); t += dt;
      shake *= Math.exp(-real * 4.5);
      if (hit) ripple(); else fall(dt, eye);
      drift(dt);
      waves = waves.filter((w) => {
        w.t += dt;
        const k = clamp(w.t / w.dur);
        if (w.t > 0) { w.node.scale.setScalar(1 + (1 - (1 - k) ** 2.4) * w.size); glow(w.node).opacity = 0.85 * (1 - k); }
        if (k === 1) w.node.visible = false;
        return k < 1;
      });
    },
    dispose() {
      root.visible = false; inst.count = 0;
      for (const o of towers) { o.rotation.z = 0; o.position.y = 0; }
    },
  };
}
