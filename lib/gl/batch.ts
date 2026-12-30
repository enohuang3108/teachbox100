// 很多物件一次畫完：每個物件自己的參數（矩陣、量化範圍、toon 材質）放進一張浮點貼圖，一列一個，頂點只帶「我是第幾列」。
// shader 的算式跟一個一個畫時一樣（shaders.ts 的 BATCH），所以會動的也能一起，只要更新它那一列。
// 顯示卡弱的裝置慢在「叫顯示卡畫」的次數，不是三角形。
import type { Draw, Geo, ToonMat } from "./renderer";

/** 一列幾個 texel：矩陣 4、量化範圍 2、材質 7、重複擺放的顏色 1 與矩陣 4。順序跟 shaders.ts 的 loadRow 一起改 */
export const ROW = 18;
/** 一個頂點 16 bytes：位置 u16 x3、第幾列 u16、法線 i8 x2＋補 2、頂點色 u8 x4 */
const STRIDE = 16;
export const ROW_ATTR = 9;

export interface Shape { pos: Uint16Array; nor: Int8Array | null; idx: Uint16Array | Uint32Array; col: Uint8Array | null }
/** 重複擺放的佔連續好幾列，頂點也各抄一份：第 i 份從 first + i * geo.v 開始 */
interface Slot { geo: Geo; row: number; first: number; idx: Shape["idx"]; copies: number; seen: number; written?: boolean }
/** 一串要畫的：同一份索引，成員與順序沒變就不用重排 */
interface List { vao: WebGLVertexArrayObject; index: WebGLBuffer; members: Draw[]; slots: Slot[]; count: number }

/** 重複擺放幾份以內才拆開來放：更多的一次畫一整批本來就划算，拆開反而要多處理很多頂點（城堡戰拆到 48 份時，顯示卡每格多 24%） */
const COPIES = 8;
const ALONE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
/** 能不能放進來：不變形、整個形狀都畫的 toon。重複擺放的裡面要一直不動（moved 記著動過的），整組一起移動沒關係 */
export const fits = (d: Draw, moved: WeakSet<Draw>): d is Draw & { mat: ToonMat } =>
  d.mat.k === "toon" && !d.range && d.geo.version === undefined && (!d.instances || (!d.lazyShadow && d.instances.count <= COPIES && !moved.has(d)));

/** 沒有磚紋、窗格、裂痕、格紋：shader 的 PLAIN 少算很多，顯示卡弱的裝置差得出來。頂點色沒開 tint 時，藍色那一格是裂痕 */
export const isPlain = (d: Draw) => { const m = d.mat as ToonMat; return m.brick <= 0.5 && m.pane[0] <= 0 && !(m.checker && m.checker[3] > 0) && (m.tint > 0.5 || (m.crack <= 0.01 && !d.geo.colored && !d.geo.arrays?.col && !d.instances?.colors)); };

/** 一個物件的那一列；重複擺放的是第 copy 份 */
export function writeRow(out: Float32Array, at: number, d: Draw, copy = 0) {
  const m = d.mat as ToonMat, { min, max } = d.geo, c = m.checker, many = d.instances, tone = many?.colors;
  out.set(d.model, at);
  // 兩個矩陣分開存、在 shader 裡乘：先乘好的話最後一位小數會不一樣
  out.set(many ? many.matrices.subarray(copy * 16, copy * 16 + 16) : ALONE, at + 56);
  out.set([
    min[0], min[1], min[2], 0,
    max[0] - min[0], max[1] - min[1], max[2] - min[2], d.receive ? 1 : 0,
    m.top[0], m.top[1], m.top[2], m.ao,
    m.left[0], m.left[1], m.left[2], m.aoBase,
    m.right[0], m.right[1], m.right[2], m.crack,
    m.pane[0], m.pane[1], m.pane[2], m.depth,
    m.hole[0], m.hole[1], m.hole[2], m.brick,
    c ? c[0] : 0, c ? c[1] : 0, c ? c[2] : 0, c ? c[3] : 0,
    m.tint, m.flash ?? 0, m.shade, 0,
    tone ? tone[copy * 3] : 1, tone ? tone[copy * 3 + 1] : 1, tone ? tone[copy * 3 + 2] : 1, many ? 1 : 0,
  ], at + 16);
}

/** 最多分成幾段畫 */
const PIECES = 5;
/** 鏡頭外的跳過：把看得到的連成幾段 [從第幾個索引, 幾個]，中間空得最少的先接起來。sizes 是每個成員幾個索引 */
export function pieces(sizes: number[], shown: boolean[], most = PIECES): [number, number][] {
  const runs: [number, number][] = [];
  let at = 0;
  sizes.forEach((n, i) => {
    const last = runs.at(-1);
    if (shown[i]) { if (last && last[0] + last[1] === at) last[1] += n; else runs.push([at, n]); }
    at += n;
  });
  // 空隙很小的不值得多叫一次
  const gap = (i: number) => runs[i + 1][0] - runs[i][0] - runs[i][1];
  for (;;) {
    let k = -1;
    for (let i = 0; i + 1 < runs.length; i++) if (k < 0 || gap(i) < gap(k)) k = i;
    if (k < 0 || (runs.length <= most && gap(k) > 6000)) return runs;
    runs[k][1] = runs[k + 1][0] + runs[k + 1][1] - runs[k][0];
    runs.splice(k + 1, 1);
  }
}

export function createBatch(gl: WebGL2RenderingContext, shapeOf: (geo: Geo) => Shape) {
  let vertices = new ArrayBuffer(8192 * STRIDE), used = 0, sent = 0;
  let rows = new Float32Array(256 * ROW * 4), rowCount = 0, dirtyFrom = Infinity, dirtyTo = -1;
  let texture: WebGLTexture | null = null, height = 0, buffer: WebGLBuffer | null = null, room = 0, frame = 0;
  const slots = new Map<Draw, Slot>(), lists = new Map<string, List>(), one = new Float32Array(ROW * 4);

  function put(d: Draw): Slot {
    const { v } = d.geo, { pos, nor, idx, col } = shapeOf(d.geo), copies = d.instances?.count ?? 1, all = v * copies;
    if ((used + all) * STRIDE > vertices.byteLength) {
      const bigger = new ArrayBuffer(Math.max(vertices.byteLength * 2, (used + all) * STRIDE));
      new Uint8Array(bigger).set(new Uint8Array(vertices)); vertices = bigger; sent = 0;
    }
    while ((rowCount + copies) * ROW * 4 > rows.length) { const bigger = new Float32Array(rows.length * 2); bigger.set(rows); rows = bigger; dirtyFrom = 0; dirtyTo = rowCount - 1; }
    const u16 = new Uint16Array(vertices), i8 = new Int8Array(vertices), u8 = new Uint8Array(vertices), row = rowCount;
    rowCount += copies;
    for (let copy = 0, i = 0; copy < copies; copy++) for (let from = 0; from < v; from++, i++) {
      const a = (used + i) * (STRIDE / 2), b = (used + i) * STRIDE;
      u16[a] = pos[from * 3]; u16[a + 1] = pos[from * 3 + 1]; u16[a + 2] = pos[from * 3 + 2]; u16[a + 3] = row + copy;
      i8[b + 8] = nor ? nor[from * 2] : 0; i8[b + 9] = nor ? nor[from * 2 + 1] : 0;
      for (let k = 0; k < 4; k++) u8[b + 12 + k] = col ? col[from * 4 + k] : 255;
    }
    const slot = { geo: d.geo, row, first: used, idx, copies, seen: frame };
    used += all; slots.set(d, slot);
    rows.fill(NaN, row * ROW * 4, rowCount * ROW * 4); // 一定跟下面算出來的不一樣，會寫進去
    return slot;
  }
  /** 收走的太多就從頭排：碎片、換下來的東西不會一直佔著 */
  function sweep(live: Set<Draw>) {
    let kept = 0;
    for (const [d, s] of slots) if (live.has(d) || frame - s.seen < 120) kept += s.geo.v * s.copies;
    if (used < 4096 || kept * 2 > used) return;
    const keep = [...slots].filter(([d, s]) => live.has(d) || frame - s.seen < 120).map(([d]) => d);
    slots.clear(); used = sent = rowCount = 0; dirtyFrom = Infinity; dirtyTo = -1;
    for (const l of lists.values()) l.members = [];
    for (const d of keep) put(d);
  }

  /** 每一格開始：這一格會畫到的都要有位置，參數變了的那幾列送上去 */
  function sync(live: Draw[]) {
    frame++;
    let fresh = false;
    for (const d of live) {
      let s = slots.get(d);
      if (!s || s.geo !== d.geo || s.copies !== (d.instances?.count ?? 1)) { s = put(d); fresh = true; }
      s.seen = frame;
    }
    if (fresh) sweep(new Set(live));
    for (const d of live) {
      const slot = slots.get(d)!;
      for (let copy = 0; copy < slot.copies; copy++) {
        const row = slot.row + copy, at = row * ROW * 4;
        writeRow(one, 0, d, copy);
        let k = 0;
        while (k < one.length && one[k] === rows[at + k]) k++;
        if (k === one.length) {
          if (copy === 0 && slot.written) break; // 裡面的擺法不會變（變過的不收）：第一份沒變，其他份也沒變
          continue;
        }
        rows.set(one, at);
        dirtyFrom = Math.min(dirtyFrom, row); dirtyTo = Math.max(dirtyTo, row);
      }
      slot.written = true;
    }
    gl.bindVertexArray(null);
    if (sent < used) {
      buffer ??= gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      if (room < vertices.byteLength || sent === 0) { gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW); room = vertices.byteLength; }
      else gl.bufferSubData(gl.ARRAY_BUFFER, sent * STRIDE, new Uint8Array(vertices, sent * STRIDE, (used - sent) * STRIDE));
      sent = used;
    }
    if (dirtyTo < 0) return;
    gl.activeTexture(gl.TEXTURE2);
    const need = rows.length / ROW / 4;
    if (height < need) {
      if (texture) gl.deleteTexture(texture);
      texture = gl.createTexture(); height = need;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, ROW, height);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      dirtyFrom = 0; dirtyTo = rowCount - 1;
    } else gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, dirtyFrom, ROW, dirtyTo - dirtyFrom + 1, gl.RGBA, gl.FLOAT, rows.subarray(dirtyFrom * ROW * 4, (dirtyTo + 1) * ROW * 4));
    dirtyFrom = Infinity; dirtyTo = -1;
  }

  function listOf(name: string): List {
    let l = lists.get(name);
    if (l) return l;
    l = { vao: gl.createVertexArray()!, index: gl.createBuffer()!, members: [], slots: [], count: 0 };
    gl.bindVertexArray(l.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const attr = (at: number, size: number, type: number, normal: boolean, offset: number) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, type, normal, STRIDE, offset); };
    attr(0, 3, gl.UNSIGNED_SHORT, true, 0); attr(ROW_ATTR, 1, gl.UNSIGNED_SHORT, false, 6); attr(1, 2, gl.BYTE, true, 8); attr(7, 3, gl.UNSIGNED_BYTE, true, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, l.index);
    lists.set(name, l);
    return l;
  }
  /** 照順序一次畫完，回傳叫了幾次；shown 是鏡頭看得到的，給了就跳過看不到的大段落。name 是哪一串（同一串的成員多半每格都一樣，索引就不用重排）。shader 與它的共用參數由呼叫的人先設好 */
  function draw(name: string, members: Draw[], rowsAt: WebGLUniformLocation | null, shown?: Set<Draw>): number {
    const l = listOf(name);
    gl.bindVertexArray(l.vao);
    if (l.members.length !== members.length || members.some((d, i) => d !== l.members[i] || slots.get(d) !== l.slots[i])) {
      l.members = [...members]; l.slots = members.map((d) => slots.get(d)!);
      l.count = l.slots.reduce((sum, s) => sum + s.idx.length * s.copies, 0);
      const index = new Uint32Array(l.count);
      let at = 0;
      for (const { idx, first, geo, copies } of l.slots) for (let copy = 0, from = first; copy < copies; copy++, from += geo.v) for (let i = 0; i < idx.length; i++) index[at++] = idx[i] + from;
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.DYNAMIC_DRAW);
    }
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texture); gl.uniform1i(rowsAt, 2);
    const runs: [number, number][] = shown ? pieces(l.slots.map((s) => s.idx.length * s.copies), members.map((d) => shown.has(d))) : [[0, l.count]];
    for (const [from, count] of runs) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, from * 4);
    return runs.length;
  }
  return { sync, draw };
}
export type Batch = ReturnType<typeof createBatch>;
