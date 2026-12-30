// 自己的 WebGL2 渲染器：只做城堡戰用得到的——三色平塗、單一方向光陰影、重複擺放、純色材質。
// 跑在 worker 的 OffscreenCanvas 上。場景檔的格式見 scripts/launcher/export-cannon.mjs。
import { identity, invert, lookAt, multiply, ortho, type M4, type V3 } from "./math";
import { createBatch, fits, isPlain, ROW_ATTR, type Shape } from "./batch";
import { createShadowBake } from "./shadow-bake";
import { BASIC_FS, BASIC_VS, BASIC_VS_UV, DEPTH_FS, DEPTH_FS_UV, DEPTH_VS, DEPTH_VS_UV, LAMBERT_FS, LAMBERT_VS, RIM_FS, RIM_VS, TOON_FS, TOON_VS } from "./shaders";

/** 位置 u16 xyz（照外框還原）、法線八面體 i8 x2、索引存差值（wide 時是 i32，不然 i16） */
export interface Geo {
  v: number; i: number; min: V3; max: V3; big: boolean; wide?: boolean; pos: number; nor: number; idx: number;
  /** 平面著色的形狀：不存法線（nor 是 -1），頂點照位置共用，toon 在 fragment 用三角形自己算法線 */
  flat?: boolean;
  /** 有頂點色（sRGB u8 x4）；col 是它在場景檔本體裡的位移（不壓的格式） */
  colored?: boolean;
  col?: number;
  /** 執行時才做的形狀（魔法陣的平面）：直接帶陣列，不從場景檔讀 */
  arrays?: { pos: Uint16Array; nor: Int8Array | null; idx: Uint16Array | Uint32Array; col?: Uint8Array | null; uv?: Float32Array | null };
  /**
   * 執行時會變形或整個換掉的：改了就加一，下一格重新上傳。位置（與法線）每次都送；idx、uv、col 換成新的陣列才送。
   * 換掉整個形狀時 v、i、min、max、big（索引是不是 32 位元）一起改；一開始就要有 version 與會用到的每一種陣列（之後不能多加一種）
   */
  version?: number;
}
/**
 * 執行時才畫、會重畫的貼圖（2D 畫布上的字與圖）：材質的 map 指著它，renderer.setTexture 上傳或更新內容，freeTexture 釋放。
 * 跟 three.js 的 CanvasTexture（SRGBColorSpace）一樣用 SRGB8_ALPHA8，縮小時在線性空間平均，字的粗細才一樣
 */
export interface TextureSlot { slot: true }
export interface ToonMat { k: "toon"; top: V3; left: V3; right: V3; brick: number; ao: number; aoBase: number; crack: number; shade: number; tint: number; pane: V3; hole: V3; depth: number; checker?: [number, number, number, number];
  /** 閃白多少（0–1）：createRenderer 開了 haze 才看得到 */
  flash?: number;
  /** 兩面都畫（three.js 的 DoubleSide）：只有一層的布 */
  double?: boolean }
export interface BasicMat { k: "basic"; color: V3; opacity?: number; transparent?: boolean; double?: boolean; map?: TexImageSource | TextureSlot;
  /** 乘上頂點色與每個重複擺放的顏色（three.js 的 vertexColors、instanceColor）；沒開就只有 color */
  tint?: boolean;
  /** 不管前面有沒有東西擋著都畫（three.js 的 depthTest: false） */
  noDepth?: boolean;
  /** 疊加發光（three.js 的 AdditiveBlending）：要同時 transparent */
  blend?: "add";
  /** 貼圖透明度低於這個就不畫，影子也照著挖空（three.js 的 alphaTest）。要有 map、形狀要自己帶 uv；可以重複擺放 */
  alphaTest?: number;
  /** 不看貼圖的透明度（three.js 不透明的材質都這樣）：貼圖有挖空、形狀剛好切在邊緣時才不會透出後面的底色 */
  opaque?: boolean;
  /** 只寫深度、不上色（three.js 的 colorWrite: false）：要同時 transparent，照 order 排在要被擋的東西前面 */
  depthOnly?: boolean }
/** three.js 的 MeshLambertMaterial：半球光＋太陽＋陰影，可以有貼圖（形狀要帶 uv） */
export interface LambertMat { k: "lambert"; color: V3; opacity?: number; transparent?: boolean; double?: boolean; map?: TexImageSource | TextureSlot;
  /** 照世界座標鋪的棋盤格：另一個顏色、一格多大、從哪裡（x、z）開始 */
  checker?: { color: V3; cell: V3 };
  /** 重複擺放的每一份各貼一張（一樣大的圖，map 就不用給）：第 i 份貼 images[of[i]]（pool.ts） */
  layers?: { images: ImageBitmap[]; of: Int32Array } }
/** Lambert 的額外的光與霧（setScenic）：太陽的顏色、沒有陰影的補光（dir 朝光源、color 含強度）、霧（顏色是 sRGB，照離鏡頭的深度） */
export interface Scenic { sun: V3; fill: { dir: V3; color: V3 }; fog: { color: V3; near: number; far: number } }
/** 玻璃罩的邊緣光（自訂 shader，見 shaders.ts 的 RIM） */
export interface RimMat { k: "rim"; transparent: true }
/**
 * 單元自己的 shader（three.js 的 ShaderMaterial）。vs 用 shaders.ts 的 DECODE 開頭（位置 uQMin + aPos.xyz * uQScale、modelOf()、
 * aColor、aInstColor、aUv），uView、uProj 會自動給；fs 要自己把線性顏色轉成 sRGB。同一份 vs＋fs 只編一次。
 * uniforms 每格重送，直接改數字就好：number、2–4 個數字的陣列、16 個數字的矩陣、貼圖
 */
export interface CustomMat { k: "custom"; vs: string; fs: string; uniforms: Record<string, number | ArrayLike<number> | TexImageSource | TextureSlot>; transparent?: boolean; double?: boolean; blend?: "add";
  /** 要看影子（shaders.ts 的 SHADOW）：陰影圖與它的 uniform 由渲染器給 */
  shadow?: boolean }
export type Mat = ToonMat | BasicMat | LambertMat | RimMat | CustomMat;

export interface Draw {
  geo: Geo;
  mat: Mat;
  model: M4;
  cast: boolean;
  receive: boolean;
  /** 重複擺放：幾個、每一個的矩陣（在 model 底下） */
  instances?: { count: number; matrices: Float32Array; colors: Float32Array | null };
  visible?: boolean;
  /** 給遊戲改：重複擺放的矩陣或顏色改了，下一格重新上傳 */
  dirty?: boolean;
  /** 重複擺放改了也不自動重畫陰影圖，由呼叫的人用 invalidateShadow 決定（首頁一直走動的人羊，陰影隔幾格才更新） */
  lazyShadow?: boolean;
  /** 重複擺放、總頂點不多（首頁的人與羊、樹、石頭）：開了 batch 就拆開跟別人一起一次畫完，每一份都可以一直動。
   * alike：好幾組共用同一個素色材質、頂點很多（人與羊），自己一串，材質不用每個頂點都帶。
   * 這些要同樣投影子、吃影子，只有正面；先 warmHerd() 才不會第一格才編 shader */
  crowd?: boolean | "alike";
  /** 影子兩面都投（three.js 的 DoubleSide）：只有一層的紙用，一般實心的東西只投背面 */
  castBoth?: boolean;
  /** 半透明的畫的順序（three.js 的 renderOrder）：小的先畫，一樣的才由遠到近 */
  order?: number;
  /** 只畫索引的其中一段（three.js 的 setDrawRange）；執行時才做的形狀才能用，場景檔的三角形順序會重排 */
  range?: { start: number; count: number };
  /** 包住整個形狀的球（model 的座標）：有的話，鏡頭或陰影看不到就不畫 */
  bounds?: { c: V3; r: number };
}

type Planes = Float32Array;
/** 投影×檢視矩陣的六個面（Gribb–Hartmann），法線朝內、已正規化 */
function planesOf(m: ArrayLike<number>, out: Planes = new Float32Array(24)) {
  for (let k = 0; k < 6; k++) {
    const row = k >> 1, sign = k & 1 ? -1 : 1;
    let a = m[3] + sign * m[row], b = m[7] + sign * m[4 + row], c = m[11] + sign * m[8 + row], d = m[15] + sign * m[12 + row];
    const l = Math.hypot(a, b, c) || 1;
    a /= l; b /= l; c /= l; d /= l;
    out.set([a, b, c, d], k * 4);
  }
  return out;
}
/** 這個繪製的包圍球在不在這六個面裡面（沒有包圍球的一律畫） */
function inside(p: Planes, d: Draw) {
  if (!d.bounds) return true;
  const m = d.model, [cx, cy, cz] = d.bounds.c;
  const x = m[0] * cx + m[4] * cy + m[8] * cz + m[12], y = m[1] * cx + m[5] * cy + m[9] * cz + m[13], z = m[2] * cx + m[6] * cy + m[10] * cz + m[14];
  const scale = Math.sqrt(Math.max(m[0] * m[0] + m[1] * m[1] + m[2] * m[2], m[4] * m[4] + m[5] * m[5] + m[6] * m[6], m[8] * m[8] + m[9] * m[9] + m[10] * m[10]));
  const r = d.bounds.r * scale;
  for (let k = 0; k < 24; k += 4) if (p[k] * x + p[k + 1] * y + p[k + 2] * z + p[k + 3] < -r) return false;
  return true;
}

/** 投影子的東西在陰影圖上佔的範圍（像素 [x0, y0, x1, y1]，多留 2 像素給取樣）；m 是光的投影×檢視（正交）。重複擺放的一個一個算 */
export function shadowRect(m: ArrayLike<number>, draws: Draw[], size: number): [number, number, number, number] {
  const out: [number, number, number, number] = [size, size, 0, 0], world = identity();
  const add = (w: ArrayLike<number>, [cx, cy, cz]: V3, radius: number) => {
    const at = [0, 1, 2].map((r) => w[r] * cx + w[4 + r] * cy + w[8 + r] * cz + w[12 + r]);
    const r = radius * Math.max(...[0, 4, 8].map((c) => Math.hypot(w[c], w[c + 1], w[c + 2])));
    for (let k = 0; k < 2; k++) {
      const mid = m[k] * at[0] + m[4 + k] * at[1] + m[8 + k] * at[2] + m[12 + k], half = r * Math.hypot(m[k], m[4 + k], m[8 + k]);
      out[k] = Math.min(out[k], Math.max(0, Math.floor(((mid - half + 1) / 2) * size) - 2));
      out[k + 2] = Math.max(out[k + 2], Math.min(size, Math.ceil(((mid + half + 1) / 2) * size) + 2));
    }
  };
  for (const { model, bounds, instances, geo } of draws) {
    if (instances) {
      // 外框的中心與半條對角線：比包圍球鬆一點，但一定包得住
      const { min, max } = geo, c = min.map((v, k) => (v + max[k]) / 2) as V3, r = Math.hypot(...max.map((v, k) => v - min[k])) / 2;
      for (let i = 0; i < instances.count; i++) add(multiply(world, model, instances.matrices.subarray(i * 16, i * 16 + 16)), c, r);
    } else if (bounds) add(model, bounds.c, bounds.r);
    else return [0, 0, size, size];
  }
  return out;
}

const ATTR = { aPos: 0, aNor: 1, aInst: 2, aInstColor: 6, aColor: 7, aUv: 8, aRow: ROW_ATTR } as const;

/**
 * lazy：shader 第一次用到才編（小場景只用得到一兩支，例如骰子的小畫布）
 * haze：toon 加上遠景化進紙色與受擊閃白（setFocus、ToonMat.flash），編進同一組 shader
 */
/** 一疊貼圖最多幾張：固定，shader 才能先編 */
export const MOST_LAYERS = 32;

export function createRenderer(gl: WebGL2RenderingContext, { lazy = false, haze = false, bake = false, batch = false }: { lazy?: boolean; haze?: boolean; bake?: boolean; batch?: boolean } = {}) {
  const parallel = gl.getExtension("KHR_parallel_shader_compile");

  // ---------- shader：先丟出去編，等場景檔的時候 GPU 在背景編 ----------
  function compile(vs: string, fs: string, defines: string[]) {
    const head = (src: string) => src.replace("#version 300 es", `#version 300 es\n${defines.map((d) => `#define ${d}`).join("\n")}`);
    const program = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, head(src));
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    for (const [name, at] of Object.entries(ATTR)) gl.bindAttribLocation(program, at, name);
    gl.linkProgram(program);
    const uniforms = new Map<string, WebGLUniformLocation | null>();
    return {
      program,
      ready: () => !parallel || gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR),
      check() {
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`shader：${gl.getProgramInfoLog(program)}`);
      },
      u(name: string) {
        if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(program, name));
        return uniforms.get(name)!;
      },
    };
  }
  type Program = ReturnType<typeof compile>;
  const look = haze ? ["HAZE"] : [];
  let focus = 0;
  const sources = {
    toon: () => compile(TOON_VS, TOON_FS, look),
    toonInst: () => compile(TOON_VS, TOON_FS, [...look, "INSTANCED"]),
    toonFlat: () => compile(TOON_VS, TOON_FS, [...look, "FLAT"]),
    toonFlatInst: () => compile(TOON_VS, TOON_FS, [...look, "FLAT", "INSTANCED"]),
    basic: () => compile(BASIC_VS, BASIC_FS, []),
    basicInst: () => compile(BASIC_VS, BASIC_FS, ["INSTANCED"]),
    basicMap: () => compile(BASIC_VS_UV, BASIC_FS, ["MAP"]),
    depth: () => compile(DEPTH_VS, DEPTH_FS, []),
    depthInst: () => compile(DEPTH_VS, DEPTH_FS, ["INSTANCED"]),
    ...(batch && {
      toonBatch: () => compile(TOON_VS, TOON_FS, [...look, "BATCH"]),
      toonFlatBatch: () => compile(TOON_VS, TOON_FS, [...look, "FLAT", "BATCH"]),
      plainBatch: () => compile(TOON_VS, TOON_FS, [...look, "BATCH", "PLAIN"]),
      alikeBatch: () => compile(TOON_VS, TOON_FS, [...look, "BATCH", "PLAIN", "ALIKE"]),
      plainFlatBatch: () => compile(TOON_VS, TOON_FS, [...look, "FLAT", "BATCH", "PLAIN"]),
      depthBatch: () => compile(DEPTH_VS, DEPTH_FS, ["BATCH"]),
    }),
  };
  const programs = {} as Record<keyof typeof sources, Program>;
  /** 開了 batch，一個一個畫的這三支只剩少數特例會用到：用到才編，開場編的數量才不會變多 */
  const rare = new Set(batch ? ["toon", "toonFlat", "depth", "alikeBatch"] : []);
  for (const name of Object.keys(sources) as (keyof typeof sources)[]) {
    if (!lazy && !rare.has(name)) programs[name] = sources[name]!();
    // 列舉不到：shadersReady、dispose 只看已經編的
    else Object.defineProperty(programs, name, { configurable: true, enumerable: false, get() { const value = sources[name]!(); Object.defineProperty(programs, name, { value, enumerable: true }); return value; } });
  }
  // 少數場景才用到的（Lambert、玻璃邊緣光、帶 uv 的貼圖）：第一次用到才編，或 warm() 在背景先編
  const extra = new Map<string, Program>();
  const SOURCES: Record<string, [string, string]> = { lambert: [LAMBERT_VS, LAMBERT_FS], rim: [RIM_VS, RIM_FS], basicUv: [BASIC_VS_UV, BASIC_FS], basicTint: [BASIC_VS, BASIC_FS], depthUv: [DEPTH_VS_UV, DEPTH_FS_UV] };
  function programFor(kind: "lambert" | "rim" | "basicUv" | "basicTint" | "depthUv", defines: string[]) {
    const key = `${kind}|${defines.join(",")}`;
    if (!extra.has(key)) extra.set(key, compile(...SOURCES[kind], defines));
    return extra.get(key)!;
  }
  function customProgram(mat: CustomMat, defines: string[]) {
    const key = `custom|${defines.join(",")}|${mat.vs}|${mat.fs}`;
    if (!extra.has(key)) extra.set(key, compile(mat.vs, mat.fs, defines));
    return extra.get(key)!;
  }
  function setUniforms(p: Program, uniforms: CustomMat["uniforms"]) {
    let unit = 1; // 0 留給陰影圖
    for (const [name, value] of Object.entries(uniforms)) {
      const at = p.u(name);
      if (typeof value === "number") gl.uniform1f(at, value);
      else if ("length" in value) {
        if (value.length === 2) gl.uniform2fv(at, value as Float32List);
        else if (value.length === 3) gl.uniform3fv(at, value as Float32List);
        else if (value.length === 4) gl.uniform4fv(at, value as Float32List);
        else gl.uniformMatrix4fv(at, false, value as Float32List);
      } else { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, textureOf(value)); gl.uniform1i(at, unit++); }
    }
  }
  const shadersReady = () => Object.values(programs).every((p) => p.ready());
  let hemi = { sky: [1, 1, 1] as V3, ground: [1, 1, 1] as V3, intensity: 0 }, sunIntensity = 0, scenic: Scenic | null = null;

  // ---------- 陰影圖：深度貼圖＋硬體比較（three.js 的 PCF 也是這樣，LinearFilter 一次取 4 點） ----------
  let shadowSize = 0, shadowTex: WebGLTexture | null = null, shadowFbo: WebGLFramebuffer | null = null, shadowDirty = true;
  // bake：沒動的影子存一份底圖，每次只把會動的東西走過的那一塊複製回來、補畫它們（shadow-bake.ts）
  const shadowBake = bake ? createShadowBake() : null;
  let baked: WebGLFramebuffer | null = null, bakedBuffer: WebGLRenderbuffer | null = null, moversAt: [number, number, number, number] | null = null;
  function dropBaked() {
    if (baked) { gl.deleteFramebuffer(baked); gl.deleteRenderbuffer(bakedBuffer); }
    baked = bakedBuffer = null; moversAt = null; shadowBake?.reset();
  }
  function bakedMap() {
    if (baked) return;
    bakedBuffer = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, bakedBuffer);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, shadowSize, shadowSize);
    baked = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, baked);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, bakedBuffer);
    gl.drawBuffers([gl.NONE]);
  }
  function shadowMap(size: number) {
    if (size === shadowSize) return;
    dropBaked();
    if (shadowTex) gl.deleteTexture(shadowTex);
    if (shadowFbo) gl.deleteFramebuffer(shadowFbo);
    shadowSize = size;
    shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    shadowDirty = true;
  }

  /** 形狀的原始陣列：執行時才做的直接有，場景檔的索引存的是差值，累加還原 */
  function shapeOf(geo: Geo): Shape {
    if (geo.arrays) return { ...geo.arrays, nor: geo.flat ? null : geo.arrays.nor, col: geo.arrays.col ?? null };
    const delta = geo.wide ? new Int32Array(body, bodyAt + geo.idx, geo.i) : new Int16Array(body, bodyAt + geo.idx, geo.i);
    const idx = geo.big ? new Uint32Array(geo.i) : new Uint16Array(geo.i);
    for (let k = 0, at = 0; k < geo.i; k++) idx[k] = at += delta[k];
    return { idx, pos: new Uint16Array(body, bodyAt + geo.pos, geo.v * 3), nor: geo.flat ? null : new Int8Array(body, bodyAt + geo.nor, geo.v * 2), col: geo.colored && geo.col !== undefined ? new Uint8Array(body, bodyAt + geo.col, geo.v * 4) : null };
  }
  const batches = batch ? createBatch(gl, shapeOf) : null;
  /** 重複擺放的動過一次就不再拆開放（每格都要重寫整串） */
  const lively = new WeakSet<Draw>(), met = new WeakSet<Draw>();
  const joins = (d: Draw) => fits(d, lively);
  const alike = (d: Draw) => d.crowd === "alike" && !d.geo.flat;
  /** 人羊那種：住在一起的一群（同一個 bounds、同一個材質）一串，主畫面與影子共用同一份索引（頂點多，不跟別的東西一起重排） */
  let herds: { name: string; members: Draw[] }[] = [];
  const herdNames = new Map<object, string>();
  function gather(joined: Draw[]) {
    const near = new Map<object, Draw[]>();
    for (const d of joined) if (alike(d)) { const key = d.bounds ?? d.mat, g = near.get(key); if (g) g.push(d); else near.set(key, [d]); }
    herds = [...near].map(([key, members]) => { if (!herdNames.has(key)) herdNames.set(key, `人群${herdNames.size}`); return { name: herdNames.get(key)!, members }; });
  }
  /** 一次畫完的一串：shader 的共用參數先設好；兩面都畫的另一串 */
  function submitAll(name: string, p: Program, list: Draw[], both: (d: Draw) => boolean, shown?: Set<Draw>) {
    for (const two of [false, true]) {
      const members = list.filter((d) => both(d) === two);
      if (!members.length) continue;
      if (two) gl.disable(gl.CULL_FACE);
      drawCalls.last += batches!.draw(name + (two ? "|兩面" : ""), members, p.u("uRows"), shown);
      if (two) gl.enable(gl.CULL_FACE);
    }
  }

  // ---------- 形狀上傳：同一個形狀（同一段二進位）只上傳一次 ----------
  const buffers = new Map<number | Geo, { pos: WebGLBuffer; nor: WebGLBuffer | null; idx: WebGLBuffer; col?: WebGLBuffer | null; uv?: WebGLBuffer | null; version?: number; sent?: NonNullable<Geo["arrays"]> }>();
  let body: ArrayBuffer, bodyAt = 0;
  function upload(geo: Geo) {
    const key = geo.arrays ? geo : geo.pos;
    const had = buffers.get(key);
    if (had && had.version !== geo.version && geo.arrays) {
      // 變形過的形狀：同一組緩衝重新填（VAO 記的是緩衝，不用重做）
      const next = geo.arrays, sent = had.sent!;
      gl.bindVertexArray(null);
      if (next.idx !== sent.idx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, had.idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, next.idx, gl.DYNAMIC_DRAW); }
      if (had.uv && next.uv && next.uv !== sent.uv) { gl.bindBuffer(gl.ARRAY_BUFFER, had.uv); gl.bufferData(gl.ARRAY_BUFFER, next.uv, gl.DYNAMIC_DRAW); }
      if (had.col && next.col && next.col !== sent.col) { gl.bindBuffer(gl.ARRAY_BUFFER, had.col); gl.bufferData(gl.ARRAY_BUFFER, next.col, gl.DYNAMIC_DRAW); }
      had.sent = { ...next };
      gl.bindBuffer(gl.ARRAY_BUFFER, had.pos); gl.bufferData(gl.ARRAY_BUFFER, geo.arrays.pos, gl.DYNAMIC_DRAW);
      if (had.nor && geo.arrays.nor) { gl.bindBuffer(gl.ARRAY_BUFFER, had.nor); gl.bufferData(gl.ARRAY_BUFFER, geo.arrays.nor, gl.DYNAMIC_DRAW); }
      had.version = geo.version;
    }
    if (had) return had;
    // 索引緩衝綁在「目前的 VAO」上：先解開，免得把上一個物件的索引換掉
    gl.bindVertexArray(null);
    const make = (target: number, view: ArrayBufferView) => { const b = gl.createBuffer()!; gl.bindBuffer(target, b); gl.bufferData(target, view, gl.STATIC_DRAW); return b; };
    if (geo.arrays) {
      const own = { pos: make(gl.ARRAY_BUFFER, geo.arrays.pos), nor: geo.arrays.nor && !geo.flat ? make(gl.ARRAY_BUFFER, geo.arrays.nor) : null, idx: make(gl.ELEMENT_ARRAY_BUFFER, geo.arrays.idx), col: geo.arrays.col ? make(gl.ARRAY_BUFFER, geo.arrays.col) : null, uv: geo.arrays.uv ? make(gl.ARRAY_BUFFER, geo.arrays.uv) : null, version: geo.version, sent: { ...geo.arrays } };
      buffers.set(key, own);
      return own;
    }
    // 索引存的是差值：累加還原
    const delta = geo.wide ? new Int32Array(body, bodyAt + geo.idx, geo.i) : new Int16Array(body, bodyAt + geo.idx, geo.i);
    const index = geo.big ? new Uint32Array(geo.i) : new Uint16Array(geo.i);
    for (let k = 0, at = 0; k < geo.i; k++) index[k] = at += delta[k];
    const out = {
      pos: make(gl.ARRAY_BUFFER, new Uint16Array(body, bodyAt + geo.pos, geo.v * 3)),
      nor: geo.flat ? null : make(gl.ARRAY_BUFFER, new Int8Array(body, bodyAt + geo.nor, geo.v * 2)),
      idx: make(gl.ELEMENT_ARRAY_BUFFER, index),
      col: geo.colored && geo.col !== undefined ? make(gl.ARRAY_BUFFER, new Uint8Array(body, bodyAt + geo.col, geo.v * 4)) : null,
      uv: null,
    };
    buffers.set(key, out);
    return out;
  }
  /** 收掉不再用的執行時形狀 */
  function freeGeo(geo: Geo) {
    const key = geo.arrays ? geo : geo.pos, b = buffers.get(key);
    if (!b) return;
    for (const one of [b.pos, b.nor, b.idx, b.col, b.uv]) if (one) gl.deleteBuffer(one);
    buffers.delete(key);
  }
  const vaos = new WeakMap<Draw, { geo: Geo; vao: WebGLVertexArrayObject; inst: WebGLBuffer | null; color: WebGLBuffer | null }>();
  function vaoOf(d: Draw) {
    if (d.geo.arrays && d.geo.version !== undefined) upload(d.geo); // 變形過的形狀先重新上傳
    let entry = vaos.get(d);
    if (entry && entry.geo !== d.geo) { // 換成別的形狀：重新接
      gl.deleteVertexArray(entry.vao); for (const b of [entry.inst, entry.color]) if (b) gl.deleteBuffer(b);
      entry = undefined; if (d.instances) d.dirty = true;
    }
    if (entry && !d.dirty) return entry.vao;
    if (!entry) {
      const b = upload(d.geo), vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.pos);
      gl.enableVertexAttribArray(ATTR.aPos);
      gl.vertexAttribPointer(ATTR.aPos, 3, gl.UNSIGNED_SHORT, true, 6, 0);
      if (b.nor) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b.nor);
        gl.enableVertexAttribArray(ATTR.aNor);
        gl.vertexAttribPointer(ATTR.aNor, 2, gl.BYTE, true, 2, 0);
      }
      if (b.col) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b.col);
        gl.enableVertexAttribArray(ATTR.aColor);
        gl.vertexAttribPointer(ATTR.aColor, 3, gl.UNSIGNED_BYTE, true, 4, 0);
      }
      if (b.uv) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b.uv);
        gl.enableVertexAttribArray(ATTR.aUv);
        gl.vertexAttribPointer(ATTR.aUv, 2, gl.FLOAT, false, 8, 0);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.idx);
      let inst: WebGLBuffer | null = null, color: WebGLBuffer | null = null;
      if (d.instances) {
        inst = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, inst);
        for (let c = 0; c < 4; c++) {
          gl.enableVertexAttribArray(ATTR.aInst + c);
          gl.vertexAttribPointer(ATTR.aInst + c, 4, gl.FLOAT, false, 64, c * 16);
          gl.vertexAttribDivisor(ATTR.aInst + c, 1);
        }
        if (d.instances.colors) {
          color = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, color);
          gl.enableVertexAttribArray(ATTR.aInstColor);
          gl.vertexAttribPointer(ATTR.aInstColor, 3, gl.FLOAT, false, 12, 0);
          gl.vertexAttribDivisor(ATTR.aInstColor, 1);
        }
      }
      entry = { geo: d.geo, vao, inst, color };
      vaos.set(d, entry);
    }
    if (d.instances) {
      gl.bindVertexArray(entry.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, entry.inst);
      gl.bufferData(gl.ARRAY_BUFFER, d.instances.matrices, gl.DYNAMIC_DRAW);
      if (entry.color && d.instances.colors) { gl.bindBuffer(gl.ARRAY_BUFFER, entry.color); gl.bufferData(gl.ARRAY_BUFFER, d.instances.colors, gl.DYNAMIC_DRAW); }
      if (d.cast && !d.lazyShadow) shadowDirty = true; // 粒子、碎石不投影子，改了不用重畫陰影
    }
    if (d.dirty && d.instances) shadowBake?.touch(d);
    d.dirty = false;
    return entry.vao;
  }

  // ---------- 光源與相機 ----------
  const view = identity(), proj = identity(), cameraWorld = identity(), lightViewProj = identity(), shadowMatrix = identity();
  const viewProj = identity(), camPlanes: Planes = new Float32Array(24), lightPlanes: Planes = new Float32Array(24);
  let cameraPos: V3 = [0, 0, 0];
  let light = { bias: 0, normalBias: 0, radius: 1 }, sideRight: V3 = [1, 0, 0], shadowColor: V3 = [0.64, 0.66, 0.82], sunDir: V3 = [0, 1, 0];

  function setLight(l: { position: V3; target: V3; camera: { left: number; right: number; top: number; bottom: number; near: number; far: number }; size: number; bias: number; normalBias: number; radius: number }) {
    light = l;
    const lv = invert(identity(), lookAt(identity(), l.position, l.target));
    const lp = ortho(identity(), l.camera.left, l.camera.right, l.camera.top, l.camera.bottom, l.camera.near, l.camera.far);
    multiply(lightViewProj, lp, lv);
    planesOf(lightViewProj, lightPlanes);
    const dx = l.position[0] - l.target[0], dy = l.position[1] - l.target[1], dz = l.position[2] - l.target[2], dl = Math.hypot(dx, dy, dz) || 1;
    sunDir = [dx / dl, dy / dl, dz / dl];
    // three.js 的 shadow.matrix：把 -1..1 換到貼圖的 0..1
    multiply(shadowMatrix, new Float32Array([0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0, 0.5, 0.5, 0.5, 1]), lightViewProj);
    shadowMap(l.size);
    shadowBake?.reset(); // 光換了，存著的底圖就不對了
    shadowDirty = true;
  }

  // ---------- 貼圖（魔法陣）：同一張圖只上傳一次 ----------
  const textures = new Map<TexImageSource, WebGLTexture>();
  const isSlot = (map: TexImageSource | TextureSlot): map is TextureSlot => (map as TextureSlot).slot === true; // 頁面上的元素也有 slot 屬性，是字串
  const slots = new Map<TextureSlot, WebGLTexture>();
  const anisotropic = gl.getExtension("EXT_texture_filter_anisotropic");
  /** 上傳或換掉 slot 的內容（可以用同一塊畫布輪流畫很多張） */
  function setTexture(slot: TextureSlot, source: TexImageSource, anisotropy = 1) {
    let tex = slots.get(slot);
    const fresh = !tex;
    if (!tex) slots.set(slot, (tex = gl.createTexture()!));
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (!fresh) return;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (anisotropic && anisotropy > 1) gl.texParameterf(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(anisotropy, gl.getParameter(anisotropic.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }
  function freeTexture(slot: TextureSlot) { const tex = slots.get(slot); if (tex) { gl.deleteTexture(tex); slots.delete(slot); } }
  function textureOf(image: TexImageSource | TextureSlot) {
    if (isSlot(image)) return slots.get(image) ?? null;
    let tex = textures.get(image);
    if (tex) return tex;
    tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    // three.js 的 CanvasTexture 預設上下翻（uv 的 0 在下面）
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    textures.set(image, tex);
    return tex;
  }

  /** 好幾張一樣大的圖放成一疊，設定跟 textureOf 一樣 */
  const stacks = new Map<ImageBitmap[], WebGLTexture>();
  function layersOf(images: ImageBitmap[]) {
    let tex = stacks.get(images);
    if (tex) return tex;
    const { width: w, height: h } = images[0];
    tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h, images.length);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    images.forEach((image, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, image));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    stacks.set(images, tex);
    return tex;
  }

  // ---------- 畫 ----------
  const cutout = (m: Mat): m is BasicMat => m.k === "basic" && !!m.alphaTest && !!m.map;
  let width = 1, height = 1;
  /** last：上一格的繪製次數（含陰影圖）；shadow：其中畫陰影圖的；seen／live：鏡頭看得到的繪製、全部可見的繪製 */
  const drawCalls = { last: 0, shadow: 0, seen: 0, live: 0 };
  function setGeo(p: Program, g: Geo) {
    gl.uniform3f(p.u("uQMin"), g.min[0], g.min[1], g.min[2]);
    gl.uniform3f(p.u("uQScale"), g.max[0] - g.min[0], g.max[1] - g.min[1], g.max[2] - g.min[2]);
  }
  function submit(d: Draw, p: Program) {
    gl.bindVertexArray(vaoOf(d));
    gl.uniformMatrix4fv(p.u("uModel"), false, d.model);
    setGeo(p, d.geo);
    const type = d.geo.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    if (d.instances) gl.drawElementsInstanced(gl.TRIANGLES, d.geo.i, type, 0, d.instances.count);
    else if (d.range) gl.drawElements(gl.TRIANGLES, d.range.count, type, d.range.start * (d.geo.big ? 4 : 2));
    else gl.drawElements(gl.TRIANGLES, d.geo.i, type, 0);
    drawCalls.last++;
  }

  /** 把投影子的畫進現在綁著的陰影圖。all 是那一串的成員，可以比 casters 多：不動的東西把光照範圍外的也放著，捲動時只換要畫哪幾段，索引不用整份重排 */
  function castInto(casters: Draw[], name: string, all: Draw[]) {
    gl.cullFace(gl.FRONT);
    const joined: Draw[] = batches ? casters.filter(joins) : [];
    if (joined.length) {
      gl.useProgram(programs.depthBatch!.program);
      gl.uniformMatrix4fv(programs.depthBatch!.u("uLightViewProj"), false, lightViewProj);
      const some = new Set(joined);
      if (joined.some((d) => !alike(d))) submitAll(`影子|${name}`, programs.depthBatch!, all.filter((d) => !alike(d)), (d) => !!d.castBoth, some);
      for (const herd of herds) if (herd.members.some((d) => some.has(d))) submitAll(herd.name, programs.depthBatch!, herd.members, () => false, some);
      casters = casters.filter((d) => !joins(d));
    }
    for (const inst of [false, true]) {
      if (!casters.some((d) => !!d.instances === inst && !cutout(d.mat))) continue;
      const p = inst ? programs.depthInst : programs.depth;
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.u("uLightViewProj"), false, lightViewProj);
      for (const d of casters) if (!!d.instances === inst && !cutout(d.mat)) {
        if (d.castBoth) gl.disable(gl.CULL_FACE);
        submit(d, p);
        if (d.castBoth) gl.enable(gl.CULL_FACE);
      }
    }
    // 挖空的貼圖：影子也要照貼圖的形狀
    for (const d of casters) {
      if (!cutout(d.mat)) continue;
      const p = programFor("depthUv", d.instances ? ["INSTANCED"] : []);
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.u("uLightViewProj"), false, lightViewProj);
      gl.uniform1f(p.u("uAlphaTest"), d.mat.alphaTest!); gl.uniform1f(p.u("uOpacity"), d.mat.opacity ?? 1);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, textureOf(d.mat.map!)); gl.uniform1i(p.u("uMap"), 1);
      submit(d, p);
    }
  }

  /** 沒動的留在底圖，只補會動的那一塊 */
  function patchShadow(casters: Draw[], all: Draw[]) {
    const { rebake, statics, movers } = shadowBake!.sort(casters);
    bakedMap();
    gl.viewport(0, 0, shadowSize, shadowSize);
    if (rebake) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, baked);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const moving = new Set(movers);
      castInto(statics, "底圖", all.filter((d) => !moving.has(d))); // 小空隙會順便畫到，會動的不能在這一串裡
    }
    const now = shadowRect(lightViewProj, movers, shadowSize), old = rebake ? null : moversAt;
    const [x0, y0, x1, y1] = old ? [Math.min(old[0], now[0]), Math.min(old[1], now[1]), Math.max(old[2], now[2]), Math.max(old[3], now[3])] : [0, 0, shadowSize, shadowSize];
    if (x1 > x0 && y1 > y0) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, baked);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, shadowFbo);
      gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
      castInto(movers, "會動的", movers.filter(joins));
    }
    moversAt = now;
  }

  /** toon 的材質 */
  function paint(p: Program, m: ToonMat, receive: boolean) {
    gl.uniform3f(p.u("uTop"), ...m.top);
    gl.uniform3f(p.u("uLeft"), ...m.left);
    gl.uniform3f(p.u("uRight"), ...m.right);
    gl.uniform1f(p.u("uBrick"), m.brick);
    gl.uniform1f(p.u("uAO"), m.ao);
    gl.uniform1f(p.u("uAOBase"), m.aoBase);
    gl.uniform1f(p.u("uCrack"), m.crack);
    gl.uniform1f(p.u("uShade"), m.shade);
    gl.uniform1f(p.u("uTint"), m.tint);
    gl.uniform3f(p.u("uPane"), ...m.pane);
    gl.uniform3f(p.u("uHole"), ...m.hole);
    gl.uniform1f(p.u("uDepth"), m.depth);
    gl.uniform4f(p.u("uChecker"), ...(m.checker ?? ([0, 0, 0, 0] as const)));
    gl.uniform1f(p.u("uReceive"), receive ? 1 : 0);
    if (haze) gl.uniform1f(p.u("uFlash"), m.flash ?? 0);
  }

  function render(draws: Draw[]) {
    drawCalls.last = 0; drawCalls.shadow = 0;
    const live = draws.filter((d) => d.visible !== false && (!d.instances || d.instances.count > 0));
    // 鏡頭看不到的不畫（陰影圖另外照光的範圍挑）
    planesOf(multiply(viewProj, proj, view), camPlanes);
    const seen = live.filter((d) => inside(camPlanes, d));
    const shown = batches ? new Set(seen) : undefined;
    drawCalls.seen = seen.length; drawCalls.live = live.length;
    if (batches) for (const d of live) if (d.instances) { if (d.dirty && met.has(d)) { lively.add(d); if (d.cast && !d.lazyShadow) shadowDirty = true; } met.add(d); if (joins(d)) { if (d.dirty) shadowBake?.touch(d); d.dirty = false; } }
    // 藏起來的也留在串裡（batch.ts 的 hide）：東西出現、消失時索引不用整份重排
    const joined = batches ? draws.filter((d) => joins(d) && d.instances?.count !== 0) : [], all = joined.filter((d) => d.cast);
    gather(joined);
    batches?.sync(joined, (d) => shown!.has(d) || (d.cast && inside(lightPlanes, d)));
    for (const d of live) if (!batches || !joins(d)) vaoOf(d); // 改過的重複擺放先上傳，陰影才知道要不要重畫
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    const casters = () => live.filter((d) => d.cast && inside(lightPlanes, d));
    if (shadowDirty && shadowFbo) {
      // 陰影圖只在投影子的東西動了才重畫（場景不動時整段跳過）
      if (shadowBake) patchShadow(casters(), all);
      else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
        gl.viewport(0, 0, shadowSize, shadowSize);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        castInto(casters(), "全部", all);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      shadowDirty = false;
      drawCalls.shadow = drawCalls.last;
    }
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.cullFace(gl.BACK);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    for (const [inst, flat] of [[false, false], [true, false], [false, true], [true, true]]) {
      const all = inst ? [] : joined.filter((d) => !!d.geo.flat === flat), rest = seen.filter((d) => d.mat.k === "toon" && !!d.instances === inst && !!d.geo.flat === flat && !(batches && joins(d)));
      const common = (p: Program) => {
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.u("uView"), false, view);
      gl.uniformMatrix4fv(p.u("uProj"), false, proj);
      gl.uniformMatrix4fv(p.u("uShadowMatrix"), false, shadowMatrix);
      gl.uniform3f(p.u("uCameraPos"), ...cameraPos);
      gl.uniform1f(p.u("uNormalBias"), light.normalBias);
      gl.uniform3f(p.u("uSideRight"), ...sideRight);
      gl.uniform3f(p.u("uShadow"), ...shadowColor);
      gl.uniform1i(p.u("uShadowMap"), 0);
      gl.uniform2f(p.u("uShadowMapSize"), shadowSize, shadowSize);
      gl.uniform1f(p.u("uShadowBias"), light.bias);
      gl.uniform1f(p.u("uShadowRadius"), light.radius);
      if (haze) gl.uniform1f(p.u("uFocus"), focus);
      if (inst) gl.vertexAttrib3f(ATTR.aInstColor, 1, 1, 1); // 沒有顏色的重複擺放：白
      gl.vertexAttrib3f(ATTR.aColor, 1, 1, 1); // 沒有頂點色的形狀：白
      };
      for (const plain of [true, false]) {
        const some = all.filter((d) => !alike(d) && isPlain(d) === plain);
        if (!some.length) continue;
        const p = (plain ? (flat ? programs.plainFlatBatch : programs.plainBatch) : flat ? programs.toonFlatBatch : programs.toonBatch)!;
        common(p);
        submitAll(`${flat ? "平面" : "一般"}${plain ? "素色" : ""}`, p, some, (d) => !!(d.mat as ToonMat).double, shown);
      }
      if (!flat && !inst) for (const { name, members } of herds) {
        if (!members.some((d) => shown!.has(d))) continue;
        const p = programs.alikeBatch!, mat = members[0].mat as ToonMat;
        common(p); paint(p, mat, members[0].receive);
        submitAll(name, p, members, () => false, shown);
      }
      if (!rest.length) continue;
      const p = flat ? (inst ? programs.toonFlatInst : programs.toonFlat) : inst ? programs.toonInst : programs.toon;
      common(p);
      for (const d of rest) {
        const m = d.mat as ToonMat;
        paint(p, m, d.receive);
        if (m.double) gl.disable(gl.CULL_FACE);
        submit(d, p);
        if (m.double) gl.enable(gl.CULL_FACE);
      }
    }
    // 其他材質：純色、Lambert、玻璃邊緣光
    const other = (d: Draw) => {
      const mat = d.mat as Exclude<Mat, ToonMat>;
      const defines = [...(d.instances ? ["INSTANCED"] : [])];
      let p: Program;
      if (mat.k === "custom") p = customProgram(mat, defines);
      else if (mat.k === "rim") p = programFor("rim", defines);
      else if (mat.k === "lambert") p = programFor("lambert", [...defines, ...(d.geo.flat ? ["FLAT"] : []), ...(mat.map ? ["MAP"] : []), ...(mat.map && isSlot(mat.map) ? ["SLOT"] : []), ...(scenic ? ["SCENIC"] : []), ...(mat.checker ? ["CHECKER"] : []), ...(mat.layers ? ["MAP", `LAYERS ${MOST_LAYERS}`] : [])]);
      else if (mat.tint) p = programFor("basicTint", [...defines, "TINT"]);
      else if (mat.map && d.geo.arrays?.uv) p = programFor("basicUv", [...defines, "MAP", "UV", ...(isSlot(mat.map) ? ["SLOT"] : []), ...(mat.alphaTest ? ["ALPHATEST"] : []), ...(mat.opaque ? ["OPAQUE"] : [])]);
      else p = mat.map ? programs.basicMap : d.instances ? programs.basicInst : programs.basic;
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.u("uView"), false, view);
      gl.uniformMatrix4fv(p.u("uProj"), false, proj);
      if (mat.k === "custom") {
        setUniforms(p, mat.uniforms);
        if (mat.shadow) {
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadowTex); gl.uniform1i(p.u("uShadowMap"), 0);
          gl.uniformMatrix4fv(p.u("uShadowMatrix"), false, shadowMatrix); gl.uniform1f(p.u("uNormalBias"), light.normalBias);
          gl.uniform2f(p.u("uShadowMapSize"), shadowSize, shadowSize);
          gl.uniform1f(p.u("uShadowBias"), light.bias); gl.uniform1f(p.u("uShadowRadius"), light.radius); gl.uniform1f(p.u("uReceive"), d.receive ? 1 : 0);
        }
      }
      else if (mat.k !== "rim") {
        gl.uniform3f(p.u("uColor"), ...mat.color);
        gl.uniform1f(p.u("uOpacity"), mat.opacity ?? 1);
        if (mat.map) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, textureOf(mat.map)); gl.uniform1i(p.u("uMap"), 1); }
        if (mat.k === "basic" && mat.alphaTest) gl.uniform1f(p.u("uAlphaTest"), mat.alphaTest);
      }
      if (mat.k === "lambert") {
        gl.uniform3f(p.u("uSky"), ...hemi.sky); gl.uniform3f(p.u("uGround"), ...hemi.ground); gl.uniform1f(p.u("uHemi"), hemi.intensity);
        gl.uniform3f(p.u("uSunDir"), ...sunDir); gl.uniform1f(p.u("uSun"), sunIntensity);
        gl.uniformMatrix4fv(p.u("uShadowMatrix"), false, shadowMatrix);
        gl.uniform1f(p.u("uNormalBias"), light.normalBias);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadowTex);
        gl.uniform1i(p.u("uShadowMap"), 0);
        gl.uniform2f(p.u("uShadowMapSize"), shadowSize, shadowSize);
        gl.uniform1f(p.u("uShadowBias"), light.bias);
        gl.uniform1f(p.u("uShadowRadius"), light.radius);
        gl.uniform1f(p.u("uReceive"), d.receive ? 1 : 0);
        if (d.instances) gl.vertexAttrib3f(ATTR.aInstColor, 1, 1, 1);
        if (mat.layers) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, layersOf(mat.layers.images)); gl.uniform1i(p.u("uMap"), 1); gl.uniform1iv(p.u("uLayerOf"), mat.layers.of); }
        if (mat.checker) { gl.uniform3f(p.u("uChecker"), ...mat.checker.color); gl.uniform3f(p.u("uCell"), ...mat.checker.cell); }
        if (scenic) {
          gl.vertexAttrib3f(ATTR.aColor, 1, 1, 1); // 整個場景都沒有 toon 時，沒有人先設成白
          gl.uniform3f(p.u("uSunColor"), ...scenic.sun);
          gl.uniform3f(p.u("uFillDir"), ...scenic.fill.dir); gl.uniform3f(p.u("uFillColor"), ...scenic.fill.color);
          gl.uniform3f(p.u("uFog"), ...scenic.fog.color); gl.uniform2f(p.u("uFogRange"), scenic.fog.near, scenic.fog.far);
        }
      }
      if (mat.k === "custom" || (mat.k === "basic" && mat.tint)) { gl.vertexAttrib3f(ATTR.aColor, 1, 1, 1); gl.vertexAttrib3f(ATTR.aInstColor, 1, 1, 1); }
      if (mat.k !== "rim" && mat.double) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
      submit(d, p);
    };
    const isClear = (m: Mat) => m.k !== "toon" && !!m.transparent && (m.k === "rim" || m.k === "custom" || (m.opacity ?? 1) > 0.001);
    for (const d of seen) if (d.mat.k !== "toon" && !d.mat.transparent) other(d);
    // 半透明：先照 order，再由遠到近、不寫深度（three.js 的透明物件也是這樣排）
    const clear = seen.filter((d) => isClear(d.mat));
    if (clear.length) {
      const far = (d: Draw) => (d.model[12] - cameraPos[0]) ** 2 + (d.model[13] - cameraPos[1]) ** 2 + (d.model[14] - cameraPos[2]) ** 2;
      clear.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || far(b) - far(a));
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      for (const d of clear) {
        if ("blend" in d.mat && d.mat.blend === "add") gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
        else gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        const through = d.mat.k === "basic" && d.mat.noDepth;
        const veil = d.mat.k === "basic" && d.mat.depthOnly;
        if (through) gl.disable(gl.DEPTH_TEST);
        if (veil) { gl.colorMask(false, false, false, false); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); } // 之後同一個形狀再上色，深度剛好相等也要畫
        other(d);
        if (veil) { gl.colorMask(true, true, true, true); gl.depthMask(false); }
        if (through) gl.enable(gl.DEPTH_TEST);
      }
      gl.depthMask(true);
      gl.depthFunc(gl.LESS);
      gl.disable(gl.BLEND);
    }
    gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(null);
  }

  return {
    gl,
    programs,
    shadersReady,
    checkShaders: () => Object.values(programs).forEach((p) => p.check()),
    drawCalls,
    /** 場景檔的二進位部分：形狀的位移都相對這一段 */
    setBody(buffer: ArrayBuffer, at: number) { body = buffer; bodyAt = at; },
    setLight,
    setLook(next: { sideRight: V3; shadowColor: V3 }) { sideRight = next.sideRight; shadowColor = next.shadowColor; },
    /** 鏡頭對焦在多遠：比它遠的慢慢化進紙色（要開 haze） */
    setFocus(distance: number) { focus = distance; },
    /** Lambert 用的光（three.js 的 HemisphereLight＋DirectionalLight 的強度，顏色是線性的） */
    setLights(next: { sky: V3; ground: V3; hemi: number; sun: number }) { hemi = { sky: next.sky, ground: next.ground, intensity: next.hemi }; sunIntensity = next.sun; },
    /** Lambert 加上有顏色的太陽、補光與霧；每格都可以換。null（預設）是沒有 */
    setScenic(next: Scenic | null) { scenic = next; },
    /** 只搬太陽與陰影範圍，陰影貼圖維持現在的大小（降畫質時不會放大又縮小） */
    moveLight(l: Omit<Parameters<typeof setLight>[0], "size">) { setLight({ ...l, size: shadowSize }); },
    /** 先在背景編好之後才會用到的 shader（第一次畫到時才不會卡一下） */
    /** 同上，人羊那種（Draw.crowd 是 alike）的 */
    warmHerd() { void programs.alikeBatch; },
    /** 同上，貼圖放成一疊的 Lambert（pool.ts） */
    warmLayers(flat: boolean) { programFor("lambert", ["INSTANCED", ...(flat ? ["FLAT"] : []), "MAP", `LAYERS ${MOST_LAYERS}`]); },
    /** 同上，單元自己的 shader */
    warmCustom(mat: CustomMat, instanced = false) { customProgram(mat, instanced ? ["INSTANCED"] : []); },
    warm(kinds: { kind: "lambert" | "rim" | "basicUv" | "basicTint" | "depthUv"; defines: string[] }[]) { for (const k of kinds) programFor(k.kind, k.defines); },
    setCamera(world: M4, projection: M4) {
      cameraWorld.set(world);
      invert(view, world);
      proj.set(projection);
      cameraPos = [world[12], world[13], world[14]];
    },
    setSize(w: number, h: number) { width = w; height = h; },
    /** 會重畫的貼圖（TextureSlot）：上傳或更新、釋放 */
    setTexture,
    freeTexture,
    freeGeo,
    setShadowSize: shadowMap,
    invalidateShadow() { shadowDirty = true; },
    render,
    dispose() {
      Object.values(programs).forEach((p) => gl.deleteProgram(p.program));
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
export type Renderer = ReturnType<typeof createRenderer>;
