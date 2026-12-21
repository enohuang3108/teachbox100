// 自己的 WebGL2 渲染器：只做城堡戰用得到的——三色平塗、單一方向光陰影、重複擺放、純色材質。
// 跑在 worker 的 OffscreenCanvas 上。場景檔的格式見 scripts/launcher/export-cannon.mjs。
import { identity, invert, lookAt, multiply, ortho, type M4, type V3 } from "./math";
import { BASIC_FS, BASIC_VS, BASIC_VS_UV, DEPTH_FS, DEPTH_VS, TOON_FS, TOON_VS } from "./shaders";

/** 位置 u16 xyz（照外框還原）、法線八面體 i8 x2、索引存差值（wide 時是 i32，不然 i16） */
export interface Geo {
  v: number; i: number; min: V3; max: V3; big: boolean; wide?: boolean; pos: number; nor: number; idx: number;
  /** 平面著色的形狀：不存法線（nor 是 -1），頂點照位置共用，toon 在 fragment 用三角形自己算法線 */
  flat?: boolean;
  /** 有頂點色（sRGB u8 x4）；col 是它在場景檔本體裡的位移（不壓的格式） */
  colored?: boolean;
  col?: number;
  /** 執行時才做的形狀（魔法陣的平面）：直接帶陣列，不從場景檔讀 */
  arrays?: { pos: Uint16Array; nor: Int8Array | null; idx: Uint16Array | Uint32Array; col?: Uint8Array | null };
}
export interface ToonMat { k: "toon"; top: V3; left: V3; right: V3; brick: number; ao: number; aoBase: number; crack: number; shade: number; tint: number; pane: V3; hole: V3; depth: number; checker?: [number, number, number, number] }
export interface BasicMat { k: "basic"; color: V3; opacity?: number; transparent?: boolean; double?: boolean; map?: TexImageSource }
export type Mat = ToonMat | BasicMat;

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

const ATTR = { aPos: 0, aNor: 1, aInst: 2, aInstColor: 6, aColor: 7 } as const;

export function createRenderer(gl: WebGL2RenderingContext) {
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
  const programs = {
    toon: compile(TOON_VS, TOON_FS, []),
    toonInst: compile(TOON_VS, TOON_FS, ["INSTANCED"]),
    toonFlat: compile(TOON_VS, TOON_FS, ["FLAT"]),
    toonFlatInst: compile(TOON_VS, TOON_FS, ["FLAT", "INSTANCED"]),
    basic: compile(BASIC_VS, BASIC_FS, []),
    basicInst: compile(BASIC_VS, BASIC_FS, ["INSTANCED"]),
    basicMap: compile(BASIC_VS_UV, BASIC_FS, ["MAP"]),
    depth: compile(DEPTH_VS, DEPTH_FS, []),
    depthInst: compile(DEPTH_VS, DEPTH_FS, ["INSTANCED"]),
  };
  const shadersReady = () => Object.values(programs).every((p) => p.ready());

  // ---------- 陰影圖：深度貼圖＋硬體比較（three.js 的 PCF 也是這樣，LinearFilter 一次取 4 點） ----------
  let shadowSize = 0, shadowTex: WebGLTexture | null = null, shadowFbo: WebGLFramebuffer | null = null, shadowDirty = true;
  function shadowMap(size: number) {
    if (size === shadowSize) return;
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

  // ---------- 形狀上傳：同一個形狀（同一段二進位）只上傳一次 ----------
  const buffers = new Map<number | Geo, { pos: WebGLBuffer; nor: WebGLBuffer | null; idx: WebGLBuffer; col?: WebGLBuffer | null }>();
  let body: ArrayBuffer, bodyAt = 0;
  function upload(geo: Geo) {
    const key = geo.arrays ? geo : geo.pos;
    if (buffers.has(key)) return buffers.get(key)!;
    // 索引緩衝綁在「目前的 VAO」上：先解開，免得把上一個物件的索引換掉
    gl.bindVertexArray(null);
    const make = (target: number, view: ArrayBufferView) => { const b = gl.createBuffer()!; gl.bindBuffer(target, b); gl.bufferData(target, view, gl.STATIC_DRAW); return b; };
    if (geo.arrays) {
      const own = { pos: make(gl.ARRAY_BUFFER, geo.arrays.pos), nor: geo.arrays.nor && !geo.flat ? make(gl.ARRAY_BUFFER, geo.arrays.nor) : null, idx: make(gl.ELEMENT_ARRAY_BUFFER, geo.arrays.idx), col: geo.arrays.col ? make(gl.ARRAY_BUFFER, geo.arrays.col) : null };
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
    };
    buffers.set(key, out);
    return out;
  }
  const vaos = new WeakMap<Draw, { vao: WebGLVertexArrayObject; inst: WebGLBuffer | null; color: WebGLBuffer | null }>();
  function vaoOf(d: Draw) {
    let entry = vaos.get(d);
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
      entry = { vao, inst, color };
      vaos.set(d, entry);
    }
    if (d.instances) {
      gl.bindVertexArray(entry.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, entry.inst);
      gl.bufferData(gl.ARRAY_BUFFER, d.instances.matrices, gl.DYNAMIC_DRAW);
      if (entry.color && d.instances.colors) { gl.bindBuffer(gl.ARRAY_BUFFER, entry.color); gl.bufferData(gl.ARRAY_BUFFER, d.instances.colors, gl.DYNAMIC_DRAW); }
      if (d.cast && !d.lazyShadow) shadowDirty = true; // 粒子、碎石不投影子，改了不用重畫陰影
    }
    d.dirty = false;
    return entry.vao;
  }

  // ---------- 光源與相機 ----------
  const view = identity(), proj = identity(), cameraWorld = identity(), lightViewProj = identity(), shadowMatrix = identity();
  const viewProj = identity(), camPlanes: Planes = new Float32Array(24), lightPlanes: Planes = new Float32Array(24);
  let cameraPos: V3 = [0, 0, 0];
  let light = { bias: 0, normalBias: 0, radius: 1 }, sideRight: V3 = [1, 0, 0], shadowColor: V3 = [0.64, 0.66, 0.82];

  function setLight(l: { position: V3; target: V3; camera: { left: number; right: number; top: number; bottom: number; near: number; far: number }; size: number; bias: number; normalBias: number; radius: number }) {
    light = l;
    const lv = invert(identity(), lookAt(identity(), l.position, l.target));
    const lp = ortho(identity(), l.camera.left, l.camera.right, l.camera.top, l.camera.bottom, l.camera.near, l.camera.far);
    multiply(lightViewProj, lp, lv);
    planesOf(lightViewProj, lightPlanes);
    // three.js 的 shadow.matrix：把 -1..1 換到貼圖的 0..1
    multiply(shadowMatrix, new Float32Array([0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0, 0.5, 0.5, 0.5, 1]), lightViewProj);
    shadowMap(l.size);
    shadowDirty = true;
  }

  // ---------- 貼圖（魔法陣）：同一張圖只上傳一次 ----------
  const textures = new Map<TexImageSource, WebGLTexture>();
  function textureOf(image: TexImageSource) {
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

  // ---------- 畫 ----------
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
    else gl.drawElements(gl.TRIANGLES, d.geo.i, type, 0);
    drawCalls.last++;
  }

  function render(draws: Draw[]) {
    drawCalls.last = 0; drawCalls.shadow = 0;
    const live = draws.filter((d) => d.visible !== false && (!d.instances || d.instances.count > 0));
    // 鏡頭看不到的不畫（陰影圖另外照光的範圍挑）
    planesOf(multiply(viewProj, proj, view), camPlanes);
    const seen = live.filter((d) => inside(camPlanes, d));
    drawCalls.seen = seen.length; drawCalls.live = live.length;
    live.forEach(vaoOf); // 改過的重複擺放先上傳，陰影才知道要不要重畫
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    if (shadowDirty && shadowFbo) {
      // 陰影圖只在投影子的東西動了才重畫（場景不動時整段跳過）
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
      gl.viewport(0, 0, shadowSize, shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.cullFace(gl.FRONT);
      for (const inst of [false, true]) {
        const p = inst ? programs.depthInst : programs.depth;
        gl.useProgram(p.program);
        gl.uniformMatrix4fv(p.u("uLightViewProj"), false, lightViewProj);
        for (const d of live) if (d.cast && !!d.instances === inst && inside(lightPlanes, d)) submit(d, p);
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
      const p = flat ? (inst ? programs.toonFlatInst : programs.toonFlat) : inst ? programs.toonInst : programs.toon;
      if (!seen.some((d) => d.mat.k === "toon" && !!d.instances === inst && !!d.geo.flat === flat)) continue;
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
      if (inst) gl.vertexAttrib3f(ATTR.aInstColor, 1, 1, 1); // 沒有顏色的重複擺放：白
      gl.vertexAttrib3f(ATTR.aColor, 1, 1, 1); // 沒有頂點色的形狀：白
      for (const d of seen) {
        if (d.mat.k !== "toon" || !!d.instances !== inst || !!d.geo.flat !== flat) continue;
        const m = d.mat;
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
        gl.uniform1f(p.u("uReceive"), d.receive ? 1 : 0);
        submit(d, p);
      }
    }
    const basic = (d: Draw, mat: BasicMat) => {
      const p = mat.map ? programs.basicMap : d.instances ? programs.basicInst : programs.basic;
      gl.useProgram(p.program);
      gl.uniformMatrix4fv(p.u("uView"), false, view);
      gl.uniformMatrix4fv(p.u("uProj"), false, proj);
      gl.uniform3f(p.u("uColor"), ...mat.color);
      gl.uniform1f(p.u("uOpacity"), mat.opacity ?? 1);
      if (mat.map) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, textureOf(mat.map)); gl.uniform1i(p.u("uMap"), 1); }
      if (mat.double) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
      submit(d, p);
    };
    const opaque = seen.filter((d) => d.mat.k === "basic" && !(d.mat as BasicMat).transparent);
    for (const d of opaque) basic(d, d.mat as BasicMat);
    // 半透明：由遠到近、不寫深度（three.js 的透明物件也是這樣排）
    const clear = seen.filter((d) => d.mat.k === "basic" && (d.mat as BasicMat).transparent && ((d.mat as BasicMat).opacity ?? 1) > 0.001);
    if (clear.length) {
      const far = (d: Draw) => (d.model[12] - cameraPos[0]) ** 2 + (d.model[13] - cameraPos[1]) ** 2 + (d.model[14] - cameraPos[2]) ** 2;
      clear.sort((a, b) => far(b) - far(a));
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (const d of clear) basic(d, d.mat as BasicMat);
      gl.depthMask(true);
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
    setCamera(world: M4, projection: M4) {
      cameraWorld.set(world);
      invert(view, world);
      proj.set(projection);
      cameraPos = [world[12], world[13], world[14]];
    },
    setSize(w: number, h: number) { width = w; height = h; },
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
