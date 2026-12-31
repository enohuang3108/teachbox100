// 托盤裡的大骰子怎麼擺、怎麼滾：純數學，three.js 版（components/draw/models.js）與自己的引擎（components/draw-lite/machines/dice.ts）共用。
// 軌跡是烘好的（public/3d_model/dice-throws.json），朝上那一面丟之前先轉好。
import { ROLL_MS, type DiceMode } from "@/lib/dice/game";
import { rotate, quatAxisAngle, quatMul, quatSlerp, type Quat } from "@/lib/gl/quat";
import { FACE_NORMALS, facing as orient, samplePose, type Vec } from "@/lib/monopoly/dice-math";

export interface DiceView { count: number; mode: DiceMode; faces: string[]; roll: { id: number; values: number[] } | null }
/** sets[顆數 - 1][第幾顆][第幾格] = [x, y, z, 四元數] */
export type Tracks = number[][][][];
export interface DiePose { p: Vec; q: Quat }

/** 還沒擲時每顆朝上的點數 */
export const IDLE = [5, 3, 6, 2, 4, 1];
/** 軌跡是邊長 1 的骰子：size 是放大幾倍，kx／kz 是落點攤開幾倍，挑到彼此與盤邊都不穿過去的最大值。rest 是落點的 x、z、轉角 */
const THROWS: Record<number, { size: number; kx: number; kz: number; rest: Vec[] }> = {
  1: { size: 2.4, kx: 2.4, kz: 2.4, rest: [[0, 0, -0.72]] },
  2: { size: 2.2, kx: 1.98, kz: 2.2, rest: [[-2.29, 0.18, -0.05], [2.29, -0.18, -0.44]] },
  3: { size: 1.9, kx: 1.33, kz: 1.9, rest: [[-3.69, 0.43, -0.05], [0.21, -0.26, 0.75], [3.49, -0.17, 0.7]] },
  4: { size: 1.8, kx: 2.16, kz: 1.35, rest: [[-2.22, 1.36, -0.02], [2.35, 1.01, -0.44], [-1.7, -1.71, -0.67], [1.57, -0.67, 0.11]] },
  5: { size: 1.7, kx: 1.36, kz: 1.7, rest: [[-3.58, 1.32, -0.04], [0.3, 0.64, 0.73], [3.57, 0.65, -0.51], [-1.92, -0.87, -0.56], [1.63, -1.74, 0.5]] },
  6: { size: 1.7, kx: 1.36, kz: 1.53, rest: [[-3.41, 1.65, -0.04], [0.47, 0.98, 0.73], [3.74, 0.98, -0.51], [-2.68, -0.52, -0.58], [-0.67, -1.07, -0.02], [2.56, -2.01, 0.12]] },
};
const FELT = 1.01;
/** 從軌跡的最高點接手，前面 LIFT 毫秒把骰子從盤上拋到那裡 */
const APEX = 38, LIFT = 300;
/** 每一面的字往哪邊是上 */
export const FACE_UP: Vec[] = FACE_NORMALS.map((n) => (n[1] ? [0, 0, -n[1]] : [0, 1, 0]));

const landingOf = (track: number[][]) => track[track.length - 1].slice(3, 7) as Quat;

export function createTray() {
  const poses: DiePose[] = IDLE.map(() => ({ p: [0, 0, 0], q: [0, 0, 0, 1] }));
  let count = 2, wordy = false, values = IDLE, tracks: Tracks | null = null, shown: number | null = null;
  let toss: { at: number; dice: { track: number[][]; turn: Quat; p: Vec; q: Quat }[] } | null = null;

  /** 骰子落地是 landing 時，怎麼轉才會 value 朝上；文字再轉正面向鏡頭 */
  function facing(value: number, landing: Quat): Quat {
    const q = orient(value, landing);
    if (!wordy) return q;
    const up = rotate(rotate(FACE_UP[value - 1], q), landing);
    return quatMul(q, quatAxisAngle(FACE_NORMALS[value - 1], Math.atan2(up[0], -up[2])));
  }
  function place(i: number, x: number, y: number, z: number, q: Quat) {
    const { size } = THROWS[count];
    // 文字轉正後角的位置會變，最低的角不能陷進盤底
    const low = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec[]).reduce((s, axis) => s + Math.abs(rotate(axis, q)[1]), 0) / 2;
    poses[i] = { p: [x, FELT + size * Math.max(y, low), z], q };
  }
  function settle() {
    const { rest, kx, kz } = THROWS[count]; toss = null;
    rest.forEach(([x, z, yaw], i) => {
      const track = tracks?.[count - 1][i], landing = track ? landingOf(track) : quatAxisAngle([0, 1, 0], yaw);
      place(i, x * kx, 0.5, z * kz, quatMul(landing, facing(values[i], landing)));
    });
  }
  return {
    get poses(): readonly DiePose[] { return poses; },
    get count() { return count; },
    get wordy() { return wordy; },
    get size() { return THROWS[count].size; },
    /** 軌跡到了；還沒到之前擲骰直接擺結果 */
    load(sets: Tracks | null) { tracks = sets; },
    get loaded() { return !!tracks; },
    /** roll 換了新的 id 才滾；still 是直接擺結果。正在滾就不理（回傳 false） */
    set({ count: n, mode, roll }: DiceView, still: boolean, now: number) {
      const rolling = roll && roll.id !== shown && tracks && !still && n === count;
      if (toss && roll?.id === shown) return false;
      count = n; wordy = mode === "text"; values = roll?.values ?? IDLE; if (roll) shown = roll.id;
      if (!rolling) { settle(); return true; }
      toss = { at: now, dice: tracks![count - 1].map((track, i) => ({ track, turn: facing(values[i], landingOf(track)), ...poses[i] })) };
      return true;
    },
    /** 回傳還有沒有在動 */
    step(now: number) {
      if (!toss) return false;
      const ms = now - toss.at; if (ms >= ROLL_MS) { settle(); return true; }
      const { size, kx, kz } = THROWS[count], k = Math.max(0, Math.min(1, ms / LIFT)), up = 1 - (1 - k) ** 2;
      toss.dice.forEach(({ track, turn, p, q }, i) => {
        const { position: at, rotation } = samplePose(track, APEX + (Math.max(0, ms - LIFT) / (ROLL_MS - LIFT)) * (track.length - 1 - APEX));
        const to = quatMul(rotation, turn);
        if (k === 1) place(i, at[0] * kx, at[1], at[2] * kz, to);
        else place(i, p[0] + (at[0] * kx - p[0]) * up, ((p[1] - FELT) / size) * (1 - up) + at[1] * up, p[2] + (at[2] * kz - p[2]) * up, quatSlerp(q, to, k));
      });
      return true;
    },
  };
}
export type Tray = ReturnType<typeof createTray>;
