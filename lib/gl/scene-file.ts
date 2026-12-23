// 自己引擎的場景檔（scripts/launcher/scene-export.mjs 與 export-home.mjs 匯出、pack.mjs 打包）：邊收邊畫。
// 檔案照「開場畫面上看起來多大」排好，收到一份的最後一個 byte 就解開、交給渲染器，不用等整個檔。
// 檔頭是 JSON（材質、光、items 清單＋各單元自己的欄位），本體是 meshopt 壓過的形狀、矩陣、貼圖。
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { identity, type V3 } from "./math";
import type { Draw, Geo, Mat, Renderer, TextureSlot } from "./renderer";
import { Node } from "./node";

/** 場景檔裡的形狀：meshopt 壓過的索引、位置（u16 x4）、法線（i8 x4，平面著色的沒有） */
export interface FileGeo extends Geo {
  /** 五段壓過的長度：索引、位置、法線、頂點色、貼圖座標 */
  mo: [number, number, number, number, number?];
  col?: number;
  uv?: number;
}
export interface FileMesh { geo: FileGeo; m: number; cast: boolean; receive: boolean; count?: number; inst?: number; colors?: number | null; order?: number }
export interface FileDraw extends FileMesh {
  t: "d";
  /** 這一份在本體裡的結尾：收到這裡就能畫 */
  end: number;
}
/** 會動的物件：照 three.js 的父子關係（lib/gl/node.ts），每個節點的 TRS 與掛著的形狀 */
export interface FileTree {
  name: string;
  p: V3;
  r: V3;
  s: V3;
  v: boolean;
  mesh?: FileMesh;
  children: FileTree[];
}
export interface FileNode {
  t: "n";
  /** 各單元自己定義：worker 照 role 找到要動的節點 */
  role: string;
  i: number;
  extra?: Record<string, unknown>;
  /** 樹根上面那層固定的世界矩陣 */
  parent: number[];
  tree: FileTree;
  end: number;
}
export interface SceneFile {
  version: number;
  mats: Mat[];
  items: (FileDraw | FileNode)[];
  sideRight?: V3;
  shadowColor?: V3;
  light?: Parameters<Renderer["setLight"]>[0];
  /** Lambert 用的光 */
  lights?: { sky: V3; ground: V3; hemi: number; sun: number };
  camera?: { fov: number; near: number; far: number };
  /** 貼圖（webp，本體裡的位置）：材質的 map 是第幾張；-1 是主執行緒執行時才給的 */
  textures?: { at: number; length: number; flipY: boolean }[];
}
export type Built =
  | { kind: "draw"; draw: Draw }
  | { kind: "node"; role: string; i: number; extra?: Record<string, unknown>; node: Node; parent: Float32Array; draws: Draw[] };

/** 每收到一段就呼叫：單元自己的欄位（不在 items 裡的）收齊了沒，自己看 */
export interface Chunk { filled: number; bytes: Uint8Array; bodyAt: number; itemsDone: boolean; f32: (at: number, n: number) => Float32Array; decode: (g: Geo) => Geo }

export const decoderReady = MeshoptDecoder.ready;
const MAGIC = 0x31584254;
/** 連續解形狀最多幾毫秒 */
const BREATH = 12;
/** 等到下一格畫完（requestAnimationFrame 先登記的先跑，畫面那個在前面） */
const breathe = () => new Promise<void>((next) => requestAnimationFrame(() => next()));

/**
 * 讀 gzip 過的場景檔：size 是解開後的大小（先開好空間，邊收邊填）。
 * onHeader：檔頭到了（材質、鏡頭、光）；onItem：又一份收齊了；onChunk：每收到一段；onDone：全部收齊（給之後解形狀用的函式）。
 */
export async function streamScene<F extends SceneFile>(
  body: ReadableStream<Uint8Array>,
  size: number,
  { onHeader, onItem, onChunk, onDone }: { onHeader: (file: F) => void; onItem: (item: Built) => void; onChunk?: (file: F, chunk: Chunk) => void; onDone?: (decode: (g: Geo) => Geo) => void },
) {
  const bytes = new Uint8Array(size);
  const reader = body.pipeThrough(new DecompressionStream("gzip") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>).getReader();
  let filled = 0, file: F | null = null, bodyAt = 0, next = 0;
  const waiting: Record<number, { map?: TexImageSource | TextureSlot }[]> = {}, started = new Set<number>(), decodes: Promise<void>[] = [];
  const f32 = (at: number, n: number) => new Float32Array(bytes.buffer.slice(bodyAt + at, bodyAt + at + n * 4));
  const decode = (g: Geo) => decodeGeo(g as FileGeo, bytes, bodyAt);
  for (;;) {
    const { done, value } = await reader.read();
    if (value) {
      if (filled + value.length > bytes.length) throw new Error("場景檔比預期大：重新匯出後大小沒更新");
      bytes.set(value, filled);
      filled += value.length;
    }
    if (!file && filled >= 8) {
      const dv = new DataView(bytes.buffer);
      if (dv.getUint32(0, true) !== MAGIC) throw new Error("不是場景檔");
      const length = dv.getUint32(4, true);
      if (filled >= 8 + length) {
        file = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + length))) as F;
        bodyAt = 8 + length + ((4 - (length % 4)) % 4);
        // 材質的貼圖先拿掉（畫成純色），那張圖收到、解好了再掛上；-1 由主執行緒執行時再給
        for (const m of file.mats) if ("map" in m && typeof m.map === "number") { const i = m.map as number; delete m.map; if (i >= 0) (waiting[i] ??= []).push(m); }
        onHeader(file);
      }
    }
    if (file) await decoderReady;
    let since = performance.now();
    while (file && next < file.items.length && bodyAt + file.items[next].end <= filled) {
      onItem(build(file, file.items[next], bytes, bodyAt));
      next++;
      // 慢的 CPU 一口氣解完要 0.1 秒，中間一格都送不出去；讓開一下，已經解好的先上畫面
      if (performance.now() - since > BREATH) { await breathe(); since = performance.now(); }
    }
    file?.textures?.forEach((t, i) => {
      if (started.has(i) || bodyAt + t.at + t.length > filled) return;
      started.add(i);
      const blob = new Blob([bytes.slice(bodyAt + t.at, bodyAt + t.at + t.length)], { type: "image/webp" });
      decodes.push(createImageBitmap(blob, { imageOrientation: t.flipY ? "flipY" : "none" }).then((image) => { for (const m of waiting[i] ?? []) m.map = image; }));
    });
    if (file) onChunk?.(file, { filled, bytes, bodyAt, itemsDone: next === file.items.length, f32, decode });
    if (done) break;
  }
  if (!file || next < file.items.length) throw new Error("場景檔不完整");
  onDone?.(decode);
  await Promise.all(decodes);
  return file;
}

/** 形狀的包圍球（形狀自己的座標）：由量化用的外框算 */
export function sphereOf(g: { min: V3; max: V3 }) {
  const c: V3 = [(g.min[0] + g.max[0]) / 2, (g.min[1] + g.max[1]) / 2, (g.min[2] + g.max[2]) / 2];
  return { c, r: Math.hypot(g.max[0] - g.min[0], g.max[1] - g.min[1], g.max[2] - g.min[2]) / 2 };
}
/** 重複擺放：包住每一份的球 */
export function sphereOfInstances(g: { min: V3; max: V3 }, m: Float32Array, count: number) {
  const s = sphereOf(g), lo: V3 = [Infinity, Infinity, Infinity], hi: V3 = [-Infinity, -Infinity, -Infinity], parts: [V3, number][] = [];
  for (let i = 0; i < count; i++) {
    const o = i * 16, [x, y, z] = s.c;
    const p: V3 = [m[o] * x + m[o + 4] * y + m[o + 8] * z + m[o + 12], m[o + 1] * x + m[o + 5] * y + m[o + 9] * z + m[o + 13], m[o + 2] * x + m[o + 6] * y + m[o + 10] * z + m[o + 14]];
    const scale = Math.sqrt(Math.max(m[o] ** 2 + m[o + 1] ** 2 + m[o + 2] ** 2, m[o + 4] ** 2 + m[o + 5] ** 2 + m[o + 6] ** 2, m[o + 8] ** 2 + m[o + 9] ** 2 + m[o + 10] ** 2));
    parts.push([p, s.r * scale]);
    for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[a]); hi[a] = Math.max(hi[a], p[a]); }
  }
  const c: V3 = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  return { c, r: Math.max(0, ...parts.map(([p, r]) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) + r)) };
}

/** 一份形狀＋材質變成繪製項目；model 是它跟著的矩陣（節點的 matrixWorld，或不會動的單位矩陣） */
export function drawOf(file: SceneFile, m: FileMesh, model: Float32Array, decode: (g: FileGeo) => Geo, f32: (at: number, n: number) => Float32Array): Draw {
  const matrices = m.count ? f32(m.inst!, m.count * 16) : null;
  return {
    geo: decode(m.geo), mat: file.mats[m.m], model, cast: m.cast, receive: m.receive,
    bounds: matrices ? sphereOfInstances(m.geo, matrices, m.count!) : sphereOf(m.geo), order: m.order,
    ...(matrices ? { instances: { count: m.count!, matrices, colors: m.colors != null ? f32(m.colors, m.count! * 3) : null } } : {}),
  };
}

/** 照檔案的樹長出節點（名字、TRS、掛著的形狀）；draws 收集所有掛上的繪製項目 */
export function growTree(file: SceneFile, t: FileTree, draws: Draw[], decode: (g: FileGeo) => Geo, f32: (at: number, n: number) => Float32Array): Node {
  const n = new Node();
  n.name = t.name;
  n.position.set(...t.p); n.rotation.set(...t.r); n.scale.set(...t.s); n.visible = t.v;
  if (t.mesh) { const d = drawOf(file, t.mesh, n.matrixWorld, decode, f32); n.draws.push(d); draws.push(d); }
  for (const c of t.children) n.add(growTree(file, c, draws, decode, f32));
  return n;
}

function build(file: SceneFile, item: FileDraw | FileNode, bytes: Uint8Array, bodyAt: number): Built {
  const f32 = (at: number, n: number) => new Float32Array(bytes.buffer.slice(bodyAt + at, bodyAt + at + n * 4));
  const decode = (g: FileGeo) => decodeGeo(g, bytes, bodyAt);
  if (item.t === "d") return { kind: "draw", draw: drawOf(file, item, identity(), decode, f32) };
  const draws: Draw[] = [];
  return { kind: "node", role: item.role, i: item.i, extra: item.extra, node: growTree(file, item.tree, draws, decode, f32), parent: Float32Array.from(item.parent), draws };
}

export function decodeGeo(g: FileGeo, bytes: Uint8Array, bodyAt: number): Geo {
  const part = (at: number, length: number) => bytes.subarray(bodyAt + at, bodyAt + at + length);
  const wide = new Uint16Array(g.v * 4);
  MeshoptDecoder.decodeVertexBuffer(new Uint8Array(wide.buffer), g.v, 8, part(g.pos, g.mo[1]));
  const pos = new Uint16Array(g.v * 3);
  for (let i = 0; i < g.v; i++) { pos[i * 3] = wide[i * 4]; pos[i * 3 + 1] = wide[i * 4 + 1]; pos[i * 3 + 2] = wide[i * 4 + 2]; }
  let nor: Int8Array | null = null;
  if (!g.flat) {
    const n4 = new Int8Array(g.v * 4);
    MeshoptDecoder.decodeVertexBuffer(new Uint8Array(n4.buffer), g.v, 4, part(g.nor, g.mo[2]));
    nor = new Int8Array(g.v * 2);
    for (let i = 0; i < g.v; i++) { nor[i * 2] = n4[i * 4]; nor[i * 2 + 1] = n4[i * 4 + 1]; }
  }
  const idx = g.big ? new Uint32Array(g.i) : new Uint16Array(g.i);
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(idx.buffer), g.i, g.big ? 4 : 2, part(g.idx, g.mo[0]));
  let col: Uint8Array | null = null;
  if (g.colored) {
    col = new Uint8Array(g.v * 4);
    MeshoptDecoder.decodeVertexBuffer(col, g.v, 4, part(g.col!, g.mo[3]));
  }
  let uv: Float32Array | null = null;
  if (g.uv !== undefined && g.mo[4]) {
    uv = new Float32Array(g.v * 2);
    MeshoptDecoder.decodeVertexBuffer(new Uint8Array(uv.buffer), g.v, 8, part(g.uv, g.mo[4]));
  }
  return { v: g.v, i: g.i, min: g.min, max: g.max, big: g.big, flat: g.flat, colored: g.colored, pos: 0, nor: 0, idx: 0, arrays: { pos, nor, idx, col, uv } };
}
