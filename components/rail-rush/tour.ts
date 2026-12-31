import { distanceOf, eyeOf, type Pose } from "./shots";
import { Vec } from "./vec";

const FOV = 36;
const DEG = Math.PI / 180;

/**
 * 設定頁與準備畫面的巡禮：一路不停繞一圈。火車車頭 → 側面 → 升到車尾看前面的路 → 飛過樹林 → 紅色車站繞半圈 → 拉遠看全景 → 回到火車。
 * from 是從哪裡量起（火車、終點車站、兩者之間幾成），at 是偏移；az 是從哪邊看（0 正面、90 車頭方向）、el 仰角、dist 多遠；
 * open 是鏡頭到主角之間前幾成的樹石要收掉。
 */
const STOPS: { from: number; at: [number, number, number]; az: number; el: number; dist: number; open: number }[] = [
  { from: 0, at: [-0.3, 0.7, 0], az: 58, el: 12, dist: 5, open: 0.9 },
  { from: 0, at: [-0.8, 0.75, -0.3], az: 12, el: 14, dist: 5.6, open: 0.9 },
  { from: 0, at: [0.8, 0.5, 0], az: -38, el: 27, dist: 8, open: 0.6 },
  { from: 0.5, at: [0, 0.4, 0], az: -50, el: 30, dist: 9.5, open: 0.45 },
  { from: 1, at: [0.2, 0.7, -0.6], az: -30, el: 20, dist: 7, open: 0.8 },
  { from: 1, at: [0.5, 0.8, -0.8], az: 14, el: 13, dist: 5.6, open: 0.9 },
  { from: 1, at: [0.3, 0.6, -0.6], az: 44, el: 26, dist: 7.5, open: 0.6 },
  { from: 0.6, at: [0, 0, 0], az: 24, el: 44, dist: 24, open: 0.3 },
  { from: 0, at: [1.6, 0.4, 0], az: 52, el: 28, dist: 9.5, open: 0.6 },
];
/** 全景是第幾站：減少動態時停在這裡 */
export const OVERVIEW = 7;
/** 每秒走「鏡頭距離的幾成」：照距離算，拉近時畫面才不會突然變快 */
const SPEED = 0.2;

export function createTour(train: Vec, goal: Vec, aspect: number) {
  // 畫面窄的時候退遠一點，左右才不會切到
  const wide = Math.max(1, 1.25 / aspect);
  const stop = (i: number) => {
    const s = STOPS[((i % STOPS.length) + STOPS.length) % STOPS.length];
    const look = train.clone().lerp(goal, s.from).add(new Vec(...s.at));
    return [look.x, look.y, look.z, s.az * DEG, s.el * DEG, Math.log(s.dist * wide), s.open];
  };
  const at = (u: number): Pose & { open: number } => {
    const i = Math.floor(u), k = u - i;
    const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(stop);
    const [x, y, z, azimuth, elevation, zoom, open] = b.map(
      (p, n) => p + 0.5 * k * (c[n] - a[n] + k * (2 * a[n] - 5 * p + 4 * c[n] - d[n] + k * (3 * (p - c[n]) + d[n] - a[n]))),
    );
    return { look: new Vec(x, y, z), azimuth, elevation, height: 2 * Math.exp(zoom) * Math.tan((FOV * DEG) / 2), fov: FOV, open };
  };
  /** 整圈的取樣點只算一次：每棵樹石都要查 */
  let route: { pose: ReturnType<typeof at>; eye: Vec }[] | null = null;
  return {
    at,
    /** 從 u 走 dt 秒之後在哪 */
    advance: (u: number, dt: number) => {
      const here = at(u), next = at(u + 0.01);
      const moved = eyeOf(here).distanceTo(eyeOf(next)) + here.look.distanceTo(next.look);
      return (u + (dt * SPEED * 0.01 * distanceOf(here)) / moved) % STOPS.length;
    },
    /** 整圈下來會擋到主角或撞上鏡頭的樹石：一開始就收掉，路上才不會有東西突然消失 */
    blocks: (p: Vec) => {
      if (!route) {
        route = [];
        for (let u = 0; u < STOPS.length; u += 0.08) { const pose = at(u); route.push({ pose, eye: eyeOf(pose) }); }
      }
      for (const { pose, eye } of route) {
        const dx = pose.look.x - eye.x, dz = pose.look.z - eye.z;
        const s = Math.max(0, Math.min(1, ((p.x - eye.x) * dx + (p.z - eye.z) * dz) / (dx * dx + dz * dz)));
        if (s < pose.open && eye.y + (pose.look.y - eye.y) * s < 1.7 && Math.hypot(eye.x + dx * s - p.x, eye.z + dz * s - p.z) < 1.1) return true;
      }
      return false;
    },
  };
}
