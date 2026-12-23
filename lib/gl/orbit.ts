// 繞著焦點的鏡頭（圈叉搶答、領地戰、大富翁的 three.js 版都是這一套）：方位角 az、仰角 el、距離 d，
// ox、oy 是畫面中心往哪邊偏（畫布被頂列、設定卡、題目框蓋住的部分不算可用畫面）。
// 路線（巡禮、遊戲中的角度）各單元自己算，這裡只有共用的幾何。
import { identity, invert, lookAt, multiply, perspective, type M4, type V3 } from "./math";

export interface Insets { top: number; right: number; bottom: number; left: number }
export interface Orbit { f: V3; az: number; el: number; d: number; ox: number; oy: number }

const DEG = Math.PI / 180;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** az = 0 從 +z 看過去，往 +x 轉 */
export const orbitDir = (az: number, el: number): V3 => [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];

/** 扣掉 insets 後的可用畫面：中心要偏多少（ox、oy，畫面寬高的比例）、要把 w × h（世界單位，h 是畫面上的高）框進去要多遠 */
export function framing(width: number, height: number, insets: Insets, fov: number) {
  const half = Math.tan((fov / 2) * DEG);
  const fw = Math.max(80, width - insets.left - insets.right), fh = Math.max(80, height - insets.top - insets.bottom);
  return {
    fw, fh, half,
    ox: (insets.right - insets.left) / 2 / width,
    oy: (insets.bottom - insets.top) / 2 / height,
    fit: (w: number, h: number) => Math.max((h * height) / fh, (w * height) / fw) / 2 / half,
  };
}

/** 往目標走 k（0–1）：角度取最近的那一圈（巡禮可能繞了很多圈），距離在對數上插值；沒有上一個或 k ≥ 1 就直接到 */
export function follow(pose: Orbit | null, to: Orbit, k: number): Orbit {
  if (pose) to = { ...to, az: to.az + Math.round((pose.az - to.az) / (2 * Math.PI)) * 2 * Math.PI };
  if (!pose || k >= 1) return to;
  return {
    f: [mix(pose.f[0], to.f[0], k), mix(pose.f[1], to.f[1], k), mix(pose.f[2], to.f[2], k)],
    az: mix(pose.az, to.az, k), el: mix(pose.el, to.el, k), d: Math.exp(mix(Math.log(pose.d), Math.log(to.d), k)),
    ox: mix(pose.ox, to.ox, k), oy: mix(pose.oy, to.oy, k),
  };
}

/** 照 pose 擺好相機（renderer.setCamera 收的 world、proj），回傳 viewProj（投影 3D 點到畫面用）。roll：繞視線轉；shake：鏡頭位置的抖動 */
export function orbitCamera(pose: Orbit, o: { fov: number; near: number; far: number; width: number; height: number; roll?: number; shake?: V3 }) {
  const dir = orbitDir(pose.az, pose.el), s = o.shake ?? [0, 0, 0];
  const eye: V3 = [pose.f[0] + dir[0] * pose.d + s[0], pose.f[1] + dir[1] * pose.d + s[1], pose.f[2] + dir[2] * pose.d + s[2]];
  const world = lookAt(identity(), eye, pose.f);
  if (o.roll) {
    const c = Math.cos(o.roll), n = Math.sin(o.roll);
    multiply(world, world, new Float32Array([c, n, 0, 0, -n, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  }
  const { width, height } = o;
  const proj = perspective(identity(), { fov: o.fov, aspect: width / height, near: o.near, far: o.far, view: { fullWidth: width, fullHeight: height, offsetX: pose.ox * width, offsetY: pose.oy * height, width, height } });
  const viewProj: M4 = multiply(identity(), proj, invert(identity(), world));
  return { world, proj, viewProj };
}
