// 讀 .glb 裡沒壓縮過的形狀（含 morph target），給 worker 用：不經過 three.js 的 GLTFLoader。
// 只讀位置、法線、索引、材質的底色與粗糙度，節點只算自己的位移（一番賞的票就是這樣存的）。
import { octEncode } from "./quantize";
import type { V3 } from "./math";
import type { Geo } from "./renderer";

export interface GlbPart {
  node: string; at: V3;
  material: { name: string; color: V3; roughness: number; specular: number };
  pos: Float32Array; nor: Float32Array; idx: Uint16Array | Uint32Array;
  /** 每個 morph target 的位移（相對的，跟 glTF 一樣） */
  targets: Float32Array[];
}
interface Accessor { bufferView?: number; byteOffset?: number; componentType: number; count: number; type: string; sparse?: { count: number; indices: { bufferView: number; byteOffset?: number; componentType: number }; values: { bufferView: number; byteOffset?: number } } }
interface Gltf {
  extensionsRequired?: string[];
  nodes: { name?: string; mesh?: number; translation?: V3; children?: number[]; rotation?: number[]; scale?: number[]; matrix?: number[] }[];
  meshes: { primitives: { attributes: { POSITION: number; NORMAL: number }; indices: number; material: number; targets?: { POSITION: number }[] }[] }[];
  materials: { name: string; pbrMetallicRoughness: { baseColorFactor?: number[]; roughnessFactor?: number }; extensions?: { KHR_materials_specular?: { specularFactor?: number } } }[];
  accessors: Accessor[]; bufferViews: { byteOffset?: number; byteStride?: number }[];
}
const SIZE: Record<string, number> = { SCALAR: 1, VEC3: 3 };
const VIEW = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array } as const;

export function parseGlb(buffer: ArrayBuffer): GlbPart[] {
  const head = new DataView(buffer);
  if (head.getUint32(0, true) !== 0x46546c67) throw new Error("不是 glb");
  const length = head.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length))) as Gltf, body = 20 + length + 8;
  if (json.extensionsRequired?.length) throw new Error(`glb 用了還不會讀的 ${json.extensionsRequired.join("、")}`);
  const slice = (view: number, offset: number, type: number, n: number) => {
    const { byteOffset = 0, byteStride } = json.bufferViews[view], Kind = VIEW[type as keyof typeof VIEW], at = body + byteOffset + offset;
    if (byteStride) throw new Error("glb 的頂點交錯排列，還不會讀");
    return new Kind(buffer.slice(at, at + n * Kind.BYTES_PER_ELEMENT));
  };
  const read = (i: number) => {
    const a = json.accessors[i], n = a.count * SIZE[a.type];
    const out = a.bufferView === undefined ? new Float32Array(n) : slice(a.bufferView, a.byteOffset ?? 0, a.componentType, n);
    if (a.sparse) {
      const { count, indices, values } = a.sparse, w = SIZE[a.type];
      const where = slice(indices.bufferView, indices.byteOffset ?? 0, indices.componentType, count), what = slice(values.bufferView, values.byteOffset ?? 0, a.componentType, count * w);
      where.forEach((v, k) => { for (let c = 0; c < w; c++) out[v * w + c] = what[k * w + c]; });
    }
    return out;
  };
  return json.nodes.flatMap((node) => {
    if (node.mesh === undefined) return [];
    if (node.rotation || node.scale || node.matrix || node.children) throw new Error(`glb 的節點 ${node.name} 不只有位移，還不會讀`);
    return json.meshes[node.mesh].primitives.map((p) => {
      const m = json.materials[p.material], [r, g, b] = m.pbrMetallicRoughness.baseColorFactor ?? [1, 1, 1];
      return {
        node: node.name ?? "", at: node.translation ?? [0, 0, 0],
        material: { name: m.name, color: [r, g, b] as V3, roughness: m.pbrMetallicRoughness.roughnessFactor ?? 1, specular: m.extensions?.KHR_materials_specular?.specularFactor ?? 1 },
        pos: read(p.attributes.POSITION) as Float32Array, nor: read(p.attributes.NORMAL) as Float32Array, idx: read(p.indices) as Uint16Array | Uint32Array,
        targets: (p.targets ?? []).map((t) => read(t.POSITION) as Float32Array),
      };
    });
  });
}

/** 做成引擎的形狀；blend 照每個 target 的權重（加起來不超過 1）混好頂點，下一格重新上傳。同一份 glb 要好幾個就各做一個 */
export function morphGeo({ pos, nor, idx, targets }: Pick<GlbPart, "pos" | "nor" | "idx" | "targets">): { geo: Geo; blend: (weights: ArrayLike<number>) => void } {
  const v = pos.length / 3, min: V3 = [Infinity, Infinity, Infinity], max: V3 = [-Infinity, -Infinity, -Infinity];
  // 外框固定包住原樣與每個 target 走滿的樣子，混合出來的一定在裡面
  for (const t of [null, ...targets]) for (let i = 0; i < pos.length; i++) { const c = i % 3, x = pos[i] + (t ? t[i] : 0); if (x < min[c]) min[c] = x; if (x > max[c]) max[c] = x; }
  const out = new Uint16Array(v * 3), sum = new Float32Array(pos.length), scale = [0, 1, 2].map((c) => 65535 / (max[c] - min[c] || 1));
  const geo: Geo = { v, i: idx.length, min, max, big: idx instanceof Uint32Array, pos: 0, nor: 0, idx: 0, version: 0, arrays: { pos: out, nor: octEncode(nor), idx } };
  const blend = (weights: ArrayLike<number>) => {
    sum.set(pos);
    targets.forEach((t, k) => { const w = weights[k]; if (w) for (let i = 0; i < sum.length; i++) sum[i] += t[i] * w; });
    for (let i = 0; i < sum.length; i++) out[i] = Math.round((sum[i] - min[i % 3]) * scale[i % 3]);
    geo.version = (geo.version ?? 0) + 1;
  };
  blend([]);
  return { geo, blend };
}
