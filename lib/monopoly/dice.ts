import { Quaternion, Vector3 } from "three";
import { FACE_NORMALS, facing, samplePose, topFace } from "./dice-math";

// three.js 版的包裝；算式在 dice-math.ts，跟自己的引擎共用
export const DIE_NORMALS = FACE_NORMALS.map((n) => new Vector3(...n));
export const readTopFace = (rotation: Quaternion): number => topFace(rotation.toArray());

/** Orient the numbered mesh before launch; the baked cube trajectory stays unchanged. */
export const orientDie = (value: number, landing: Quaternion): Quaternion => new Quaternion(...facing(value, landing.toArray()));

/** Sample a baked rigid-body pose, clamping browser frame times to the clip. */
export function sampleDie(track: number[][], frame: number) {
  const { position, rotation } = samplePose(track, frame);
  return { position: new Vector3(...position), rotation: new Quaternion(...rotation) };
}
