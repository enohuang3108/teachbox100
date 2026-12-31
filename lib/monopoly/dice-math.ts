// 骰子落定的方向與錄好的翻滾動作：純數學，不碰 three.js（自己的引擎在 worker 裡用）。大富翁的一次擲骰在 dice-throw.ts。
import { quatFromUnitVectors, quatSlerp, rotate, type Quat } from "@/lib/gl/quat";

export type Vec = [number, number, number];
/** glTF 的座標（Blender 的 Z 朝上匯出成 Y 朝上）：1–6 點各朝哪邊 */
export const FACE_NORMALS: Vec[] = [[0, 1, 0], [1, 0, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [0, -1, 0]];

export function topFace(rotation: Quat): number {
  return FACE_NORMALS.reduce((best, normal, index) => (rotate(normal, rotation)[1] > rotate(FACE_NORMALS[best], rotation)[1] ? index : best), 0) + 1;
}
/** 丟出去之前先把有點數的那顆轉好：錄好的軌跡不用改，落定時 value 朝上 */
export function facing(value: number, landing: Quat): Quat {
  if (!Number.isInteger(value) || value < 1 || value > 6) throw new RangeError("Invalid die value");
  return quatFromUnitVectors(FACE_NORMALS[value - 1], FACE_NORMALS[topFace(landing) - 1]) as Quat;
}
/** 錄好的動作在第 frame 格的位置與方向（超出頭尾就停在頭尾） */
export function samplePose(track: number[][], frame: number): { position: Vec; rotation: Quat } {
  const time = Math.max(0, Math.min(frame, track.length - 1)), index = Math.floor(time), k = time - index;
  const a = track[index], b = track[Math.min(index + 1, track.length - 1)];
  return { position: [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as Vec, rotation: quatSlerp(a.slice(3, 7) as Quat, b.slice(3, 7) as Quat, k) };
}
