// 首頁場景檔（scripts/launcher/export-home.mjs）：邊收邊畫。檔案照「開場畫面上看起來多大」排好，
// 收到一份的最後一個 byte 就解開、交給渲染器，不用等整個檔。
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { identity, type V3 } from "@/lib/gl/math";
import type { Draw, Geo, Mat, Renderer } from "@/lib/gl/renderer";
import { Node } from "@/lib/gl/node";
import { createFolk, type FolkFile } from "./folk";
import type { ToysFile } from "./toys";
import type { FlockFile } from "./flock";

/** 場景檔裡的形狀：meshopt 壓過的索引、位置（u16 x4）、法線（i8 x4，平面著色的沒有） */
interface FileGeo extends Geo {
  /** 五段壓過的長度：索引、位置、法線、頂點色、貼圖座標 */
  mo: [number, number, number, number, number?];
  col?: number;
  uv?: number;
}
interface FileDraw {
  t: "d";
  m: number;
  cast: boolean;
  receive: boolean;
  geo: FileGeo;
  count?: number;
  inst?: number;
  colors?: number | null;
  order?: number;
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
  mesh?: { geo: FileGeo; m: number; cast: boolean; receive: boolean; count?: number; inst?: number; colors?: number | null; order?: number };
  children: FileTree[];
}
interface FileNode {
  t: "n";
  /** car：火車；laid：鋪軌的一節；block：擋路的樹石；flag：車站旗子；glint：瀑布的反光；sway：佈景裡左右擺的 */
  role: "car" | "laid" | "block" | "flag" | "glint" | "sway";
  i: number;
  /** glint：{ offset, fall }；sway：{ top } */
  extra?: Record<string, number | boolean>;
  /** 樹根上面那層固定的世界矩陣 */
  parent: number[];
  tree: FileTree;
  end: number;
}
export interface Pose { f: V3; az: number; el: number; d: number; ox: number; oy: number }
/** scene.js 的捲動時間軸：火車里程、每一層停好的構圖 */
export interface Track {
  MILES: { open: number; stops: [number, number][] };
  holdAt: number[]; HX: number[]; HY: number[]; HZ: number[]; HW: number[];
  VIEW: number[]; VOLLEY: number[]; slopes: [number, number][]; length: number;
}
export interface HomeFile {
  version: number;
  mats: Mat[];
  items: (FileDraw | FileNode)[];
  sideRight?: V3;
  shadowColor?: V3;
  light?: Parameters<Renderer["setLight"]>[0];
  camera?: { fov: number; near: number; far: number };
  open?: { wide: Pose; narrow: Pose };
  track?: Track;
  consts?: { RAIL_TOP: number; TRAIN: number; GAP: number; CELL: number; from: number };
  /** 人、羊、鴨子（folk.ts） */
  folk?: FolkFile;
  /** 貼圖（webp，本體裡的位置）：材質的 map 是第幾張 */
  textures?: { at: number; length: number; flipY: boolean }[];
  /** 大富翁站與扭蛋站（toys.ts） */
  toys?: ToysFile;
  /** Lambert 用的光 */
  lights?: { sky: V3; ground: V3; hemi: number; sun: number };
  /** 目錄方塊、背景飄的方塊、點擊範圍（flock.ts） */
  flock?: FlockFile;
  /** 鐵軌曲線取樣（land 的座標）：每 step 一筆 x、y、z、turn、pitch */
  line?: { step: number; n: number; at: number; end: number };
}
export type Built = { kind: "draw"; draw: Draw } | { kind: "node"; role: FileNode["role"]; i: number; extra?: FileNode["extra"]; node: Node; parent: Float32Array; draws: Draw[] };

export const decoderReady = MeshoptDecoder.ready;

/**
 * 讀 gzip 過的場景檔：size 是解開後的大小（先開好空間，邊收邊填）。
 * onHeader：檔頭到了（材質、鏡頭、光）；onDraw：又一份收齊了。
 */
export async function streamScene(
  body: ReadableStream<Uint8Array>,
  size: number,
  {
    onHeader,
    onItem,
    onLine,
    onFolk,
    onDone,
  }: { onHeader: (file: HomeFile) => void; onItem: (item: Built) => void; onLine?: (line: Float32Array) => void; onFolk?: (folk: ReturnType<typeof createFolk>) => void; onDone?: (geo: (g: Geo) => Geo) => void },
) {
  const bytes = new Uint8Array(size);
  const reader = body.pipeThrough(new DecompressionStream("gzip") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>).getReader();
  let filled = 0, file: HomeFile | null = null, bodyAt = 0, next = 0, lineDone = false, folkDone = false;
  const waiting: Record<number, { map?: TexImageSource }[]> = {}, started = new Set<number>(), decodes: Promise<void>[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (value) {
      if (filled + value.length > bytes.length) throw new Error("場景檔比預期大：重新匯出後大小沒更新");
      bytes.set(value, filled);
      filled += value.length;
    }
    if (!file && filled >= 8) {
      const dv = new DataView(bytes.buffer);
      if (dv.getUint32(0, true) !== 0x31584254) throw new Error("不是首頁場景檔");
      const length = dv.getUint32(4, true);
      if (filled >= 8 + length) {
        file = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + length))) as HomeFile;
        bodyAt = 8 + length + ((4 - (length % 4)) % 4);
        // 材質的貼圖先拿掉（畫成純色），那張圖收到、解好了再掛上；紙籤（-1）由主執行緒寫好字再給
        for (const m of file.mats) if ("map" in m && typeof m.map === "number") { const i = m.map as number; delete m.map; if (i >= 0) (waiting[i] ??= []).push(m); }
        onHeader(file);
      }
    }
    if (file) await decoderReady;
    while (file && next < file.items.length && bodyAt + file.items[next].end <= filled) {
      onItem(build(file, file.items[next], bytes, bodyAt));
      next++;
    }
    if (file?.line && !lineDone && bodyAt + file.line.end <= filled) {
      lineDone = true;
      onLine?.(new Float32Array(bytes.buffer.slice(bodyAt + file.line.at, bodyAt + file.line.at + file.line.n * 5 * 4)));
    }
    file?.textures?.forEach((t, i) => {
      if (started.has(i) || bodyAt + t.at + t.length > filled) return;
      started.add(i);
      const blob = new Blob([bytes.slice(bodyAt + t.at, bodyAt + t.at + t.length)], { type: "image/webp" });
      decodes.push(createImageBitmap(blob, { imageOrientation: t.flipY ? "flipY" : "none" }).then((image) => { for (const m of waiting[i] ?? []) m.map = image; }));
    });
    if (file?.folk && !folkDone && next === file.items.length && bodyAt + file.folk.end <= filled) {
      folkDone = true;
      const f32 = (at: number, n: number) => new Float32Array(bytes.buffer.slice(bodyAt + at, bodyAt + at + n * 4));
      onFolk?.(createFolk(file.folk, file.mats, (g) => decodeGeo(g as FileGeo, bytes, bodyAt), f32));
    }
    if (done) break;
  }
  if (!file || next < file.items.length) throw new Error("場景檔不完整");
  onDone?.((g) => decodeGeo(g as FileGeo, bytes, bodyAt));
  await Promise.all(decodes);
}

/** 形狀的包圍球（形狀自己的座標）：由量化用的外框算 */
function sphereOf(g: { min: V3; max: V3 }) {
  const c: V3 = [(g.min[0] + g.max[0]) / 2, (g.min[1] + g.max[1]) / 2, (g.min[2] + g.max[2]) / 2];
  return { c, r: Math.hypot(g.max[0] - g.min[0], g.max[1] - g.min[1], g.max[2] - g.min[2]) / 2 };
}
/** 重複擺放：包住每一份的球 */
function sphereOfInstances(g: { min: V3; max: V3 }, m: Float32Array, count: number) {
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

function build(file: HomeFile, item: FileDraw | FileNode, bytes: Uint8Array, bodyAt: number): Built {
  const f32 = (at: number, n: number) => new Float32Array(bytes.buffer.slice(bodyAt + at, bodyAt + at + n * 4));
  if (item.t === "d") {
    const matrices = item.count ? f32(item.inst!, item.count * 16) : null;
    return {
      kind: "draw",
      draw: {
        geo: decodeGeo(item.geo, bytes, bodyAt), mat: file.mats[item.m], model: identity(), cast: item.cast, receive: item.receive,
        bounds: matrices ? sphereOfInstances(item.geo, matrices, item.count!) : sphereOf(item.geo), order: item.order,
        ...(matrices ? { instances: { count: item.count!, matrices, colors: item.colors != null ? f32(item.colors, item.count! * 3) : null } } : {}),
      },
    };
  }
  const draws: Draw[] = [];
  const grow = (t: FileTree): Node => {
    const n = new Node();
    n.name = t.name;
    n.position.set(...t.p); n.rotation.set(...t.r); n.scale.set(...t.s); n.visible = t.v;
    if (t.mesh) {
      const m = t.mesh, matrices = m.count ? f32(m.inst!, m.count * 16) : null, d: Draw = {
        geo: decodeGeo(m.geo, bytes, bodyAt), mat: file.mats[m.m], model: n.matrixWorld, cast: m.cast, receive: m.receive,
        bounds: matrices ? sphereOfInstances(m.geo, matrices, m.count!) : sphereOf(m.geo), order: m.order,
        ...(matrices ? { instances: { count: m.count!, matrices, colors: m.colors != null ? f32(m.colors, m.count! * 3) : null } } : {}),
      };
      n.draws.push(d); draws.push(d);
    }
    for (const c of t.children) n.add(grow(c));
    return n;
  };
  return { kind: "node", role: item.role, i: item.i, extra: item.extra, node: grow(item.tree), parent: Float32Array.from(item.parent), draws };
}

function decodeGeo(g: FileGeo, bytes: Uint8Array, bodyAt: number): Geo {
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

