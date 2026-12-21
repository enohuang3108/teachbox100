// 讀 scripts/launcher/export-cannon.mjs 匯出的城堡戰場景，變成自己引擎的繪製清單。
import { identity, type V3 } from "@/lib/gl/math";
import type { Draw, Geo, Mat, Renderer } from "@/lib/gl/renderer";

interface FileNode {
  matrix: number;
  hidden?: boolean;
  /** 城堡上的旗子（會飄）、大砲的砲管（後座力、砲口位置） */
  flag?: boolean;
  barrel?: boolean;
  /** 藤蔓：只存產生參數（seed、高、寬、歪斜、分枝），見 ivy.ts */
  ivy?: number[];
  g?: number;
  m?: number;
  cast?: boolean;
  receive?: boolean;
  count?: number;
  inst?: number;
  colors?: number | null;
  children: FileNode[];
}
interface FileTeam {
  side: number;
  island: number[];
  castleParent: number[];
  castle: FileNode;
  pieces: { type: "inst" | "mesh"; im?: number; idx?: number; child?: number; p: V3; supports: number[]; need: number }[];
  /** 打擊點（照耐久挑幾個），city 的區域座標 */
  targets: { p: V3; r: number }[];
  /** 島上台地的高度表（碎塊、小人落地用） */
  tiers: { x: number; z: number; w: number; d: number; h: number }[];
  cannonParent: number[];
  cannon: FileNode;
}
interface SceneFile {
  version: number;
  prefabs: {
    geos: Record<"ball" | "bigBall" | "puff" | "chip" | "flame" | "runBody" | "runHead" | "unitCyl" | "wave" | "core" | "tail", number>;
    mats: Record<"ball" | "puff" | "fireR" | "fireO" | "fireY" | "runRed" | "runBlue" | "skin" | "chip", number>;
  };
  isl: { cx: number; w: number; d: number };
  powerCam: {
    meteor: { near: number; chase: number; follow: number; up0: number; up1: number; chaseSec: number; fall: number; height: number; side: number; rate: number; hold: number };
    lightning: { dist: number; fy: number; up: number; side: number; rate: number; hold: number };
  };
  mats: Mat[];
  staticBatches: { m: number; cast: boolean; receive: boolean; geo: Geo }[];
  staticInstanced: { g: number; m: number; cast: boolean; receive: boolean; count: number; inst: number; colors: number | null }[];
  staticNodes: { g: number; m: number; cast: boolean; receive: boolean; matrix: number }[];
  shapes: Record<number, Geo>;
  teams: FileTeam[];
  sideRight: V3;
  shadowColor: V3;
  light: Parameters<Renderer["setLight"]>[0];
}

export function parseScene(buffer: ArrayBuffer) {
  const dv = new DataView(buffer);
  if (dv.getUint32(0, true) !== 0x31584254) throw new Error("不是城堡戰場景檔");
  const length = dv.getUint32(4, true);
  const file = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, length))) as SceneFile;
  const bodyAt = 8 + length + ((4 - (length % 4)) % 4);
  const f32 = (at: number, n: number) => new Float32Array(buffer, bodyAt + at, n);
  return { file, bodyAt, f32 };
}

/** 不會動的：地形、樹石、小屋。城堡、大砲由 game.ts 照檔案的父子關係蓋 */
export function buildScene(buffer: ArrayBuffer, renderer: Renderer) {
  const parsed = parseScene(buffer);
  const { file, bodyAt, f32 } = parsed;
  renderer.setBody(buffer, bodyAt);
  renderer.setLight(file.light);
  renderer.setLook({ sideRight: file.sideRight, shadowColor: file.shadowColor });
  const mat = (m: number) => file.mats[m];
  const draws: Draw[] = [];
  for (const b of file.staticBatches) draws.push({ geo: b.geo, mat: mat(b.m), model: identity(), cast: b.cast, receive: b.receive });
  for (const s of file.staticInstanced)
    draws.push({
      geo: file.shapes[s.g], mat: mat(s.m), model: identity(), cast: s.cast, receive: s.receive,
      instances: { count: s.count, matrices: f32(s.inst, s.count * 16).slice(), colors: s.colors !== null ? f32(s.colors, s.count * 3).slice() : null },
    });
  for (const s of file.staticNodes) draws.push({ geo: file.shapes[s.g], mat: mat(s.m), model: f32(s.matrix, 16).slice(), cast: s.cast, receive: s.receive });
  return { draws, file, f32 };
}

