// 勇者大冒險的鏡頭：設定頁的遠景、巡覽、第一人稱走路與戰鬥。照 components/quest/engine.js 的 aim 逐段搬過來，路線與節奏是同一份 route.ts。
import { clamp, contactTime, distanceFraction, dolly, EYE, focusPath, LEAP_MS, mix, PANORAMA_SECONDS, RISE_MS, smooth, type FoeKey, type route, type stations } from "@/components/quest/route";
import type { Weapon } from "@/lib/quest/game";
import { identity, invert, lookAt, multiply, perspective, type M4, type V3 } from "@/lib/gl/math";
import { compose } from "@/lib/gl/obj";
import type { Insets } from "@/lib/gl/orbit";
import { quatAxisAngle, quatFromMatrix, quatMul, quatSlerp, type Quat } from "@/lib/gl/quat";

const DEG = Math.PI / 180;
interface Previous { pitch: number; yaw: number; ox: number; oy: number }
export interface Trip extends ReturnType<typeof route> {
  key: FoeKey; station: (typeof stations)[FoeKey]; boss: boolean;
  /** 從上一隻走過來：鏡頭從那時的方向接著轉 */
  previous: Previous | null;
}
export interface Returning { from: V3; rotation: Quat; fov: number; focus: number; ox: number; oy: number; duration: number }
/** 正在出的招 */
export interface CameraShot { contact: number; heavy: boolean; correct: boolean; weapon: Weapon | null; side: number }
export interface Scene {
  view: "tour" | "ready" | "game"; trip: Trip | null; elapsed: number; returning: Returning | null; shot: CameraShot | null;
  /** 打倒巨人的那一刻 */
  winAt: number | null; still: boolean;
  /** 鏡頭直接就位：剛載入、藏著的舞台剛露出來 */
  jump: boolean;
}

export function createCamera() {
  const pos: V3 = [0, 0, 0], world = identity(), proj = identity();
  let q: Quat = [0, 0, 0, 1], pitch = 0, yaw = 0, fov = 31, focus = 0, ox = 0, oy = 0, tourTime = 0, scenicTime = 0;
  const lookTo = (at: V3) => { q = quatFromMatrix(lookAt(identity(), pos, at)); };

  function aim(dt: number, now: number, width: number, height: number, free: Insets, s: Scene) {
    const { trip, still } = s;
    const fw = Math.max(80, width - free.left - free.right), fh = Math.max(80, height - free.top - free.bottom);
    const fit = (w: number, h: number) => Math.max((h * height) / fh, (w * height) / fw);
    ox = (free.right - free.left) / 2; oy = (free.bottom - free.top) / 2;
    if (!trip) {
      if (!still) tourTime += dt;
      const az = (32 + 12 * Math.sin(tourTime * 0.17)) * DEG, el = 31 * DEG;
      fov = 14;
      focus = fit(58, 38) / (2 * Math.tan((fov * DEG) / 2));
      pos[0] = focus * Math.cos(el) * Math.sin(az); pos[1] = focus * Math.sin(el) - 0.45; pos[2] = focus * Math.cos(el) * Math.cos(az);
      lookTo([0, -0.45, 0]);
      oy += height * 0.052;
    } else if (s.view === "ready") {
      if (!still) scenicTime += dt;
      const u = (scenicTime / PANORAMA_SECONDS) % 1, eye = dolly.getPoint(u), at = focusPath.getPoint(u);
      pos[0] = eye.x; pos[1] = eye.y; pos[2] = eye.z;
      lookTo([at.x, at.y, at.z]);
      focus = Math.hypot(eye.x - at.x, eye.y - at.y, eye.z - at.z);
      fov = 43 + 12 * clamp(1.65 - width / height);
      ox = 0;
      oy = width >= 768 ? height * 0.045 : -free.top * 0.35;
    } else {
      const { path, length, end, az, walk, previous, boss, station: { at, height: h, width: w } } = trip, { elapsed, shot, returning } = s;
      const start = previous ? smooth(elapsed / 300) : 1;
      const progress = distanceFraction(Math.max(0, elapsed), walk);
      const settle = smooth((elapsed - walk * 0.63) / (walk * 0.37 + 120));
      const p = path.getPoint(progress);
      const look = trip.key === "gate" ? 4.6 : 2.35;
      const ahead = path.getPoint(clamp(progress + look / length)), behind = path.getPoint(clamp(progress - (look * 0.75) / length));
      const turn = Math.atan2(behind.x - ahead.x, behind.y - ahead.y);
      yaw = mix(previous?.yaw ?? turn, mix(turn, az, settle), start);
      const steps = Math.PI * 2 * progress * Math.round(length / 1.31);
      const bob = Math.sin(steps) * 0.031 * Math.sin(Math.PI * progress);
      const bridge = 0.19 * smooth((p.x + 7.7) / 0.68) * smooth((-3.3 - p.x) / 0.68);
      const stairs = 2 * smooth((-p.y - 1) / 3);
      pos[0] = p.x; pos[1] = EYE + bridge + stairs + bob; pos[2] = p.y;
      // 只轉頭、抬眼，答題框大小變化不把人往後推。巨人崩塌時由原地跟著核心看
      const distance = Math.hypot(end.x - at[0], end.y - at[2]);
      const since = elapsed - walk - 140, jump = clamp(since / LEAP_MS);
      const lift = boss ? -3.2 * (1 - smooth(since / RISE_MS)) : 4 * jump * (1 - jump) * h * 0.31;
      const win = s.winAt === null ? 0 : now - s.winAt;
      const lookY = at[1] + h * 0.49 + lift + 1.1 * smooth(win / 1550) - 5.1 * smooth((win - 1850) / 1500);
      pitch = mix(mix(previous?.pitch ?? -0.09, -0.09, start), Math.atan2(lookY - pos[1], distance), settle);
      let roll = 0;
      if (shot) {
        const age = now - shot.contact, strength = shot.heavy ? 0.024 : 0.014;
        if (age < 0 && shot.correct) {
          const draw = Math.sin(Math.PI * clamp(-age / contactTime(shot.weapon!, true, boss)));
          if (shot.weapon === "light") roll += shot.side * draw * 0.024;
          pitch += strength * draw;
        } else if (age >= 0) {
          // 命中瞬間才震，快速衰減。反擊時視線往後仰，斬擊帶出揮刀的方向
          const kick = strength * Math.exp(-age / 88);
          pitch += (shot.correct ? -1 : 1.7) * kick * Math.cos(age * 0.065);
          yaw += kick * shot.side * Math.sin(age * 0.088);
          roll += kick * shot.side * Math.cos(age * 0.045);
        }
      }
      // three.js 的 YXZ 歐拉角
      q = quatMul(quatMul(quatAxisAngle([0, 1, 0], yaw), quatAxisAngle([1, 0, 0], pitch)), quatAxisAngle([0, 0, 1], roll));
      focus = distance;
      const size = boss ? fit(w * 1.07, h * 1.21) : fit(w * 1.21, h * 1.42);
      const want = (2 * Math.atan(size / (2 * distance))) / DEG;
      fov = mix(fov, mix(68, want, settle), still || s.jump || (!previous && elapsed < 85) ? 1 : 1 - Math.exp(-dt * 12));
      ox = mix(previous?.ox ?? 0, ox * settle, start);
      oy = mix(previous?.oy ?? 0, oy * settle, start);
      if (returning) {
        // 先越過樹梢再降到眼高，最後一小段垂直落在起點，不會穿過車廂
        const k = smooth(1 + elapsed / returning.duration), ground = (1 - k) ** 2;
        pos[0] = mix(pos[0], returning.from[0], ground);
        pos[2] = mix(pos[2], returning.from[2], ground);
        pos[1] = mix(returning.from[1], EYE, k * k);
        q = quatSlerp(q, returning.rotation, 1 - k);
        fov = mix(returning.fov, fov, k);
        focus = mix(returning.focus, distance, k);
        ox = mix(returning.ox, ox, k);
        oy = mix(returning.oy, oy, k);
      }
    }
    compose(world, pos, q, [1, 1, 1]);
    perspective(proj, { fov, aspect: width / height, near: Math.max(0.14, focus - 47), far: focus + 85, view: { fullWidth: width, fullHeight: height, offsetX: ox, offsetY: oy, width, height } });
  }

  return {
    world, proj, pos, aim,
    get q() { return q; },
    get focus() { return focus; },
    /** 走向下一隻時從現在的方向接著轉 */
    heading: (): Previous => ({ pitch, yaw, ox, oy }),
    /** 按開始挑戰時從眼前這一幀接回步道 */
    snapshot: (duration: number): Returning => ({ from: [...pos], rotation: [...q], fov, focus, ox, oy, duration }),
    /** 巡覽從頭開始 */
    rewind() { scenicTime = 0; },
    /** 畫面座標（−1..1）換回世界座標 */
    unproject: (): M4 => invert(identity(), multiply(identity(), proj, invert(identity(), world))),
  };
}
