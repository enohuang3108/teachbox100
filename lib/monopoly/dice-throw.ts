// 大富翁擲骰的一次動作：從骰子躺著的地方拋起來、照錄好的剛體軌跡落地翻滾。純數學，three.js 版與自己的引擎共用。
// 軌跡由 design/monopoly/throw-dice.mjs 烘好，單位是骰子邊長。
import { quatMul, quatSlerp, type Quat } from "@/lib/gl/quat";
import { facing, samplePose, type Vec } from "./dice-math";

/** throws[顆數] 是好幾種丟法；hit 是第一下落地的毫秒數 */
export interface DiceMotion { fps: number; throws: Record<string, { hit: number; tracks: number[][][] }[]> }
export interface DicePose { p: Vec; q: Quat; scale: number }
export interface Throw { hit: number; ms: number; at: (ms: number) => DicePose[] }

/** 平行鏡頭看不出高低，拋得越高畫得越大一點 */
const NEARER = 0.045;
/** 每格最多走這麼久：機器卡一下時動作變慢，不會跳過拋起來那段 */
export const FRAME_MS = 50;
/** 畫布往上多留的空間（容器高的倍數），拋高了才不會被切掉 */
export const HEADROOM = 1.5;

/** 換一種丟法，不連續兩次一樣 */
export const nextThrow = (motion: DiceMotion, count: number, before: number, random = Math.random) => {
  const total = motion.throws[count].length, next = Math.floor(random() * (total - 1));
  return next >= before ? next + 1 : next;
};

/** last 是這幾顆現在躺著的樣子；沒有就從軌跡的起點。差多少從拋起到落地平均補上：等於多一點水平速度，不會先滑過去再飛 */
export function createThrow(motion: DiceMotion, kind: number, values: number[], last?: DicePose[]): Throw {
  // 左邊那顆接左邊的軌跡，空中才不會穿過彼此
  const lying = last?.length === values.length ? [...last].sort((a, b) => a.p[0] - b.p[0]) : undefined;
  const { hit, tracks } = motion.throws[values.length][kind], frames = tracks[0].length - 1;
  const dice = values.map((value, i) => {
    const track = tracks[i], turn = facing(value, track[frames].slice(3, 7) as Quat);
    const first = quatMul(track[0].slice(3, 7) as Quat, turn), from = lying?.[i];
    return { track, turn, shift: from && (from.p.map((v, k) => v - track[0][k]) as Vec), spin: from && quatMul(from.q, [-first[0], -first[1], -first[2], first[3]]) };
  });
  return {
    hit, ms: (frames / motion.fps) * 1000,
    at: (ms) => dice.map(({ track, turn, shift, spin }) => {
      const { position, rotation } = samplePose(track, (ms / 1000) * motion.fps), left = 1 - Math.max(0, Math.min(1, ms / hit));
      const q = quatMul(rotation, turn), scale = 1 + Math.max(0, position[1] - 0.8) * NEARER;
      if (!shift || !spin || !left) return { p: position, q, scale };
      return { p: position.map((v, k) => v + shift[k] * left) as Vec, q: quatMul(quatSlerp([0, 0, 0, 1], spin, left), q), scale };
    }),
  };
}

/** 鏡頭：容器裡看到的範圍固定，畫布往上多出來的部分只看得到更高的地方。width、height 是畫布的大小 */
export function diceCamera(width: number, height: number, pair: boolean) {
  const base = height / HEADROOM, aspect = width / Math.max(base, 1), span = Math.max(4.8, (pair ? 9.4 : 5.8) / aspect);
  return { left: (-span * aspect) / 2, right: (span * aspect) / 2, bottom: -span / 2, top: span * (HEADROOM - 0.5) };
}
