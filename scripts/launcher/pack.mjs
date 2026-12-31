// 自己引擎的場景檔打包：城堡戰、首頁的匯出腳本共用。格式："TBX1"、JSON 長度、JSON（補齊 4 bytes）、二進位本體，整個檔再 gzip。
import { gzipSync, brotliCompressSync, constants as zc } from "node:zlib";
import { createRequire } from "node:module";

// meshoptimizer 的編碼器（@types/three 帶進來的）：索引與頂點再壓一層，worker 用它的解碼器還原
const require = createRequire(import.meta.url);
const meshopt = await import(require.resolve("../../node_modules/.pnpm/meshoptimizer@1.0.1/node_modules/meshoptimizer/meshopt_encoder.js"));
const { MeshoptEncoder } = meshopt;
await MeshoptEncoder.ready;

/** flat：平面著色的形狀不存法線（城堡戰的檔還沒換，預設關） */
export function createPacker({ flat: detectFlat = false, compress = false } = {}) {
const chunks = [];
let offset = 0;
const push = (typed) => {
  const bytes = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength);
  const pad = (4 - (offset % 4)) % 4;
  if (pad) { chunks.push(new Uint8Array(pad)); offset += pad; }
  const at = offset;
  chunks.push(bytes);
  offset += bytes.length;
  return at;
};


// 頂點合併：同一個位置、同一個法線只存一次，改成用索引
// flat：每個三角形的三個法線都等於面的法線（平面著色）。這種不存法線、只照位置合併，toon 在 fragment 自己算
function weld(pos, nor, idx, flat = false, col = null, uv = null) {
  const map = new Map(), P = [], N = [], I = [], C = col ? [] : null, U = uv ? [] : null;
  const count = idx ? idx.length : pos.length / 3;
  for (let k = 0; k < count; k++) {
    const v = idx ? idx[k] : k;
    const at = [0, 1, 2].map((a) => Math.round(pos[v * 3 + a] * 1e4));
    let key = (flat ? at : at.concat([0, 1, 2].map((a) => Math.round(nor[v * 3 + a] * 1e3)))).join();
    if (col) key += "|" + [0, 1, 2].map((a) => Math.round(col[v * 3 + a] * 255)).join();
    if (uv) key += "|" + [0, 1].map((a) => Math.round(uv[v * 2 + a] * 4096)).join();
    let n = map.get(key);
    if (n === undefined) {
      n = P.length / 3; map.set(key, n);
      P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); N.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]);
      if (C) C.push(col[v * 3], col[v * 3 + 1], col[v * 3 + 2]);
      if (U) U.push(uv[v * 2], uv[v * 2 + 1]);
    }
    I.push(n);
  }
  return { pos: P, nor: N, idx: I, col: C, uv: U };
}
// 位置照這個形狀的外框量化成 16 位元（xyz，不留空位）；法線用八面體編碼成兩個 8 位元。
// 頂點照第一次被三角形用到的順序重排，索引存「跟前一個差多少」：gzip 從 57 KB 壓到 13 KB，worker 累加就還原
/** 平面著色：每個三角形三個頂點的法線都跟面的法線一樣（容許一點誤差）。退化的三角形不算 */
function isFlat(pos, nor, idx) {
  const count = idx ? idx.length : pos.length / 3;
  for (let k = 0; k < count; k += 3) {
    const v = [0, 1, 2].map((j) => (idx ? idx[k + j] : k + j));
    const p = v.map((i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
    const e1 = [0, 1, 2].map((a) => p[1][a] - p[0][a]), e2 = [0, 1, 2].map((a) => p[2][a] - p[0][a]);
    const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(...c);
    if (l < 1e-9) continue;
    for (const i of v) if ((c[0] * nor[i * 3] + c[1] * nor[i * 3 + 1] + c[2] * nor[i * 3 + 2]) / l < 0.995) return false;
  }
  return true;
}

function encode({ pos, nor, idx, col = null, uv = null }, flat = false) {
  const remap = new Int32Array(pos.length / 3).fill(-1), tri = new Int32Array(idx.length);
  let v = 0;
  for (let k = 0; k < idx.length; k++) { if (remap[idx[k]] < 0) remap[idx[k]] = v++; tri[k] = remap[idx[k]]; }
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length / 3; i++) if (remap[i] >= 0) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], pos[i * 3 + a]); max[a] = Math.max(max[a], pos[i * 3 + a]); }
  const q = new Uint16Array(v * 3), n = new Int8Array(flat ? 0 : v * 2);
  for (let i = 0; i < pos.length / 3; i++) {
    const j = remap[i];
    if (j < 0) continue;
    for (let a = 0; a < 3; a++) q[j * 3 + a] = Math.round(((pos[i * 3 + a] - min[a]) / (max[a] - min[a] || 1)) * 65535);
    if (flat) continue;
    let [x, y, z] = [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]];
    const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s; z /= s;
    if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)];
    n[j * 2] = Math.round(x * 127); n[j * 2 + 1] = Math.round(y * 127);
  }
  const order = new Int32Array(v); // 重排後第 j 個頂點原本是第幾個
  for (let i = 0; i < remap.length; i++) if (remap[i] >= 0) order[remap[i]] = i;
  if (compress) {
    // meshopt：頂點照快取友善的順序重排，再分別編碼索引、位置（u16 x4）、法線（i8 x4）
    const [remap2, unique] = MeshoptEncoder.reorderMesh(Uint32Array.from(tri), true, true);
    const tri2 = new Uint32Array(tri.length);
    for (let k = 0; k < tri.length; k++) tri2[k] = remap2[tri[k]];
    const q4 = new Uint16Array(unique * 4), n4 = new Int8Array(flat ? 0 : unique * 4);
    for (let j = 0; j < v; j++) { const t = remap2[j]; if (t === 0xffffffff) continue; for (let a = 0; a < 3; a++) q4[t * 4 + a] = q[j * 3 + a]; if (!flat) { n4[t * 4] = n[j * 2]; n4[t * 4 + 1] = n[j * 2 + 1]; } }
    // 重排之後三角形的順序也變了：索引照新的頂點編號
    const ib = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(tri2.buffer), tri2.length, 4);
    const vb = MeshoptEncoder.encodeVertexBuffer(new Uint8Array(q4.buffer), unique, 8);
    const nb = flat ? null : MeshoptEncoder.encodeVertexBuffer(new Uint8Array(n4.buffer), unique, 4);
    // 頂點色：three.js 的 color 是線性值，存成 sRGB 的 u8（暗色才不會斷層），shader 再轉回線性
    let cb = null;
    if (col) {
      const c4 = new Uint8Array(unique * 4);
      for (let j = 0; j < v; j++) { const t = remap2[j]; if (t === 0xffffffff) continue; for (let a = 0; a < 3; a++) c4[t * 4 + a] = Math.round(Math.pow(Math.max(0, Math.min(1, col[order[j] * 3 + a])), 1 / 2.2) * 255); }
      cb = MeshoptEncoder.encodeVertexBuffer(c4, unique, 4);
    }
    // 貼圖座標：float32 x2
    let ub = null;
    if (uv) {
      const u2 = new Float32Array(unique * 2);
      for (let j = 0; j < v; j++) { const t = remap2[j]; if (t === 0xffffffff) continue; u2[t * 2] = uv[order[j] * 2]; u2[t * 2 + 1] = uv[order[j] * 2 + 1]; }
      ub = MeshoptEncoder.encodeVertexBuffer(new Uint8Array(u2.buffer), unique, 8);
    }
    return { v: unique, i: tri.length, min, max, big: unique > 65535, mo: [ib.length, vb.length, nb?.length ?? 0, cb?.length ?? 0, ub?.length ?? 0], pos: push(vb), nor: nb ? push(nb) : -1, idx: push(ib), ...(cb ? { colored: true, col: push(cb) } : {}), ...(ub ? { uv: push(ub) } : {}), ...(flat ? { flat: true } : {}) };
  }
  const delta = new Int32Array(tri.length);
  for (let k = 0, prev = 0; k < tri.length; k++) { delta[k] = tri[k] - prev; prev = tri[k]; }
  const wide = delta.some((d) => d > 32767 || d < -32768);
  // 頂點色（不壓的格式）：sRGB 的 u8 x4，照重排後的順序
  let cb = null;
  if (col) {
    cb = new Uint8Array(v * 4);
    for (let j = 0; j < v; j++) for (let a = 0; a < 3; a++) cb[j * 4 + a] = Math.round(Math.pow(Math.max(0, Math.min(1, col[order[j] * 3 + a])), 1 / 2.2) * 255);
  }
  return { v, i: tri.length, min, max, big: v > 65535, wide, pos: push(q), nor: flat ? -1 : push(n), idx: push(wide ? delta : Int16Array.from(delta)), ...(cb ? { colored: true, col: push(cb) } : {}), ...(flat ? { flat: true } : {}) };
}

const mul = (m, x, y, z, w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];
const unit = ([x, y, z]) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const batches = new Map();
const flatOf = new WeakMap();
/** 這個形狀要不要用平面著色存（createPacker 開了 flat 才會是） */
const flatGeo = (geo) => { if (!detectFlat || geo.smooth) return false; if (!flatOf.has(geo)) flatOf.set(geo, isFlat(geo.pos, geo.nor, geo.idx)); return flatOf.get(geo); };
/** 一個形狀照原樣編碼（重複擺放、單獨的節點用） */
const encodeGeo = (geo) => { const flat = flatGeo(geo); return encode(weld(geo.pos, geo.nor, geo.idx, flat, geo.col ?? null, geo.uv ?? null), flat); };
/** 合併好的一批編碼（有一份帶頂點色，整批就都帶，沒有的補白） */
const encodeBatch = (b) => encode(weld(b.pos, b.nor, b.idx, b.flat, b.colored ? b.col : null), b.flat);
/** group：同一種材質再照位置分區合併（鏡頭看不到的那一區整批不畫） */
const addBaked = (geo, m, cast, receive, matrix, group = "") => {
  const flat = flatGeo(geo), key = `${m}|${cast}|${receive}|${flat}|${group}`;
  if (!batches.has(key)) batches.set(key, { m, cast, receive, flat, pos: [], nor: [], idx: [], col: [], colored: false });
  const b = batches.get(key), base = b.pos.length / 3, v = geo.pos.length / 3;
  for (let i = 0; i < v; i++) {
    b.pos.push(...mul(matrix, geo.pos[i * 3], geo.pos[i * 3 + 1], geo.pos[i * 3 + 2], 1));
    b.nor.push(...unit(mul(matrix, geo.nor[i * 3], geo.nor[i * 3 + 1], geo.nor[i * 3 + 2], 0)));
    b.col.push(...(geo.col ? [geo.col[i * 3], geo.col[i * 3 + 1], geo.col[i * 3 + 2]] : [1, 1, 1]));
  }
  if (geo.col) b.colored = true;
  const idx = geo.idx ?? Array.from({ length: v }, (_, i) => i);
  for (const k of idx) b.idx.push(base + k);
};

  return { push, weld, encode, encodeGeo, encodeBatch, mul, unit, batches, addBaked, get offset() { return offset; }, finish };

  /** 回傳 gzip 後的檔與大小資訊 */
  function finish(header) {
    const json = new TextEncoder().encode(JSON.stringify(header));
    const body = new Uint8Array(offset);
    let k = 0;
    for (const c of chunks) { body.set(c, k); k += c.length; }
    const out = new Uint8Array(8 + json.length + ((4 - (json.length % 4)) % 4) + body.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, 0x31584254, true); // "TBX1"
    dv.setUint32(4, json.length, true);
    out.set(json, 8);
    out.set(body, 8 + json.length + ((4 - (json.length % 4)) % 4));
    // 自己先 gzip：伺服器（next start、Vercel）不會壓 application/octet-stream，不壓的話傳的是原始大小。worker 用 DecompressionStream 解
    const packed = gzipSync(out, { level: zc.Z_BEST_COMPRESSION });
    const br = brotliCompressSync(out, { params: { [zc.BROTLI_PARAM_QUALITY]: 11 } }).length;
    return { packed, raw: out.length, json: json.length, br };
  }
}
