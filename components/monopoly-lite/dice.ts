// 擲骰的小畫布（three.js 版是 components/monopoly/DiceScene.tsx）：跟島同一個 worker，每張畫布自己一個 WebGL2。
// 錄好的翻滾動作放一次，落定後不再畫。畫布由 LiteDice.tsx 重複使用（中央一張、卡片對話框一張），不會每擲一次多開一個。
import { identity, lookAt, ortho } from "@/lib/gl/math";
import { Node } from "@/lib/gl/node";
import { CONTEXT } from "@/lib/gl/first-frame";
import { createRenderer, type CustomMat, type Draw, type Renderer } from "@/lib/gl/renderer";
import { DECODE, SHADOW } from "@/lib/gl/shaders";
import { flatGeo } from "@/lib/gl/shapes";
import { linear } from "@/lib/gl/toon-color";
import type { V3 } from "@/lib/gl/math";
import { createThrow, diceCamera, FRAME_MS, nextThrow, type DiceMotion, type DicePose, type Throw } from "@/lib/monopoly/dice-throw";
import { pixelRatio, SHADOW_LOW, startLevel } from "@/lib/three-quality";

export interface Glaze { color: V3; roughness: number }
interface Size { width: number; height: number; dpr: number }
export type DiceMessage =
  | { type: "dice-canvas"; table: number; canvas: OffscreenCanvas }
  /** still：直接擺在落地姿勢。seq 原封不動傳回去，頁面用它認是哪一次 */
  | ({ type: "dice-throw"; table: number; seq: number; values: number[]; still: boolean } & Size)
  | ({ type: "dice-size"; table: number } & Size)
  | { type: "dice-stop"; table: number };

const HEAD = `#version 300 es
precision highp float;`;
const COLOR = "vec3 sRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }";

/** three.js 的 MeshStandardMaterial（不是金屬、沒有環境貼圖）：半球光＋太陽的漫射，加太陽的 GGX 反光。平行鏡頭，視線固定是 +z */
const glazed = ({ color, roughness }: Glaze): CustomMat => ({
  k: "custom", double: true,
  uniforms: { uColor: color, uRoughness: roughness, uSky: [1, 1, 1], uGround: linear("#74664f"), uHemi: 3, uSunDir: unit([-3, 10, 5]), uSun: linear("#fff2dc").map((c) => c * 4) },
  vs: `${HEAD}
${DECODE}
uniform mat4 uView, uProj; out vec3 vN;
void main() { mat4 m = modelOf(); vN = mat3(uView) * mat3(m) * octDecode(aNor); gl_Position = uProj * uView * m * vec4(uQMin + aPos.xyz * uQScale, 1.0); }`,
  fs: `${HEAD}
uniform mat4 uView; uniform vec3 uColor, uSky, uGround, uSunDir, uSun; uniform float uRoughness, uHemi;
in vec3 vN; out vec4 fragColor;
${COLOR}
const float PI = 3.141592653589793;
void main() {
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 dxy = max(abs(dFdx(n)), abs(dFdy(n)));
  float rough = min(max(uRoughness, 0.0525) + max(max(dxy.x, dxy.y), dxy.z), 1.0), a = rough * rough, a2 = a * a;
  vec3 l = normalize(mat3(uView) * uSunDir), v = vec3(0.0, 0.0, 1.0), h = normalize(l + v), up = mat3(uView) * vec3(0.0, 1.0, 0.0);
  float nl = clamp(dot(n, l), 0.0, 1.0), nv = clamp(dot(n, v), 0.0, 1.0), nh = clamp(dot(n, h), 0.0, 1.0), vh = clamp(dot(v, h), 0.0, 1.0);
  float fresnel = exp2((-5.55473 * vh - 6.98316) * vh), F = 0.04 * (1.0 - fresnel) + fresnel;
  float V = 0.5 / max(nl * sqrt(a2 + (1.0 - a2) * nv * nv) + nv * sqrt(a2 + (1.0 - a2) * nl * nl), 1e-6);
  float q = nh * nh * (a2 - 1.0) + 1.0, D = a2 / (PI * q * q);
  vec3 diffuse = uColor / PI * (mix(uGround, uSky, 0.5 * dot(n, up) + 0.5) * uHemi + uSun * nl);
  fragColor = vec4(sRGB(diffuse + uSun * nl * F * V * D), 1.0);
}`,
});
/** three.js 的 ShadowMaterial：地面透明，只看得到影子 */
const shade: CustomMat = {
  k: "custom", transparent: true, shadow: true, uniforms: { uOpacity: 0.22 },
  vs: `${HEAD}
${DECODE}
uniform mat4 uView, uProj, uShadowMatrix; uniform float uNormalBias; out vec4 vShadowCoord;
void main() { vec4 w = modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0); vShadowCoord = uShadowMatrix * (w + vec4(0.0, uNormalBias, 0.0, 0.0)); gl_Position = uProj * uView * w; }`,
  fs: `${HEAD}
precision highp sampler2DShadow;
${SHADOW}
uniform float uOpacity; in vec4 vShadowCoord; out vec4 fragColor;
void main() { fragColor = vec4(0.0, 0.0, 0.0, uOpacity * (1.0 - getShadowMask(vShadowCoord))); }`,
};
function unit(v: V3): V3 { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; }

interface Table {
  canvas: OffscreenCanvas; renderer: Renderer | null; broken: boolean;
  dice: Node[]; draws: Draw[]; toss: Throw | null; kind: number; landed: boolean;
  /** 骰子最後躺著的樣子，下一次從這裡拋起來 */
  rest?: DicePose[];
  seq: number; /** 這次動作演到第幾毫秒 */ ms: number; before: number; still: boolean; playing: boolean; size: Size;
}

export function createDice(post: (message: Record<string, unknown>) => void) {
  const tables = new Map<number, Table>();
  let model: Node | null = null, motion: DiceMotion | null = null, broken = false, reduced = false, level = 0, looping = false;
  /** 骰子的形狀與動作檔還沒到：最後一次擲的先記著 */
  const queued = new Map<number, Extract<DiceMessage, { type: "dice-throw" }>>();
  const ground: Draw = { geo: flatGeo([-50, 0, -50, -50, 0, 50, 50, 0, 50, -50, 0, -50, 50, 0, 50, 50, 0, -50]), mat: shade, model: identity(), cast: false, receive: true };
  ground.model[13] = -0.008;
  const view = identity(), proj = identity();

  /** 頁面會丟掉這張畫布，下次擲換新的 */
  const fail = (table: number, seq: number) => { tables.delete(table); post({ type: "dice-fail", table, seq }); };
  function renderer(id: number, t: Table) {
    if (t.renderer || t.broken) return t.renderer;
    const gl = t.canvas.getContext("webgl2", CONTEXT) as WebGL2RenderingContext | null;
    if (!gl) { t.broken = true; return null; }
    t.canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); t.broken = true; t.renderer = null; if (t.playing) { t.playing = false; fail(id, t.seq); } });
    const r = createRenderer(gl, { lazy: true });
    r.setLight({ position: [-3, 10, 5], target: [0, 0, 0], camera: { left: -10, right: 10, top: 10, bottom: -10, near: 0.5, far: 500 }, size: level >= 1 ? SHADOW_LOW : 1024, bias: 0, normalBias: 0.025, radius: 1 });
    return (t.renderer = r);
  }
  function resize(t: Table) {
    const { width, height, dpr } = t.size, ratio = pixelRatio({ width, height, dpr, cap: 2, level });
    const w = Math.max(1, Math.floor(width * ratio)), h = Math.max(1, Math.floor(height * ratio));
    if (t.canvas.width !== w) t.canvas.width = w;
    if (t.canvas.height !== h) t.canvas.height = h;
    t.renderer?.setSize(w, h);
  }
  function draw(id: number, t: Table, now: number) {
    const r = t.renderer, { width, height } = t.size;
    if (!r || !t.toss) return true;
    const { toss } = t, ms = reduced || t.still || !t.playing ? toss.ms : (t.ms += Math.min(FRAME_MS, Math.max(0, now - t.before))), over = ms >= toss.ms;
    t.before = now;
    t.rest = toss.at(ms);
    t.rest.forEach(({ p, q, scale }, i) => { const die = t.dice[i]; die.position.set(...p); die.setQuaternion(q); die.scale.set(scale, scale, scale); die.updateWorld(); });
    if (!t.landed && !t.still && ms >= toss.hit) { t.landed = true; post({ type: "dice-land", table: id, seq: t.seq }); }
    if (width < 1 || height < 1) return over;
    const c = diceCamera(width, height, t.dice.length > 1);
    r.setCamera(lookAt(view, [0, 13, 10], [0, 1.3, 0]), ortho(proj, c.left, c.right, c.top, c.bottom, 0.1, 100));
    r.invalidateShadow();
    r.render([...t.draws, ground]);
    return over;
  }
  function loop(now: number) {
    looping = false;
    for (const [id, t] of tables) {
      if (!t.playing) continue;
      try { if (draw(id, t, now)) { t.playing = false; post({ type: "dice-done", table: id, seq: t.seq }); } }
      catch { t.playing = false; t.broken = true; fail(id, t.seq); }
    }
    if ([...tables.values()].some((t) => t.playing)) run();
  }
  function run() { if (!looping) { looping = true; requestAnimationFrame(loop); } }

  function toss(m: Extract<DiceMessage, { type: "dice-throw" }>) {
    const t = tables.get(m.table);
    if (!t) return fail(m.table, m.seq);
    if (!model || !motion) { queued.set(m.table, m); if (broken) load(); return; } // 動作檔上次沒抓到：再抓一次
    if (!renderer(m.table, t)) return fail(m.table, m.seq);
    t.kind = m.still ? 0 : nextThrow(motion, m.values.length, t.kind);
    t.toss = createThrow(motion, t.kind, m.values, t.rest);
    t.landed = false;
    t.dice = m.values.map(() => { const pivot = new Node(), die = model!.clone(); die.position.set(0, 0, 0); pivot.add(die); return pivot; });
    t.draws = t.dice.flatMap((d) => d.drawsDeep());
    Object.assign(t, { seq: m.seq, still: m.still, size: { width: m.width, height: m.height, dpr: m.dpr }, ms: 0, before: performance.now(), playing: true });
    resize(t); draw(m.table, t, t.before); run();
  }
  function flush() {
    if (!broken && (!model || !motion)) return;
    const waiting = [...queued.values()];
    queued.clear();
    for (const m of waiting) if (broken) fail(m.table, m.seq); else toss(m);
  }
  let origin = "";
  function load() {
    broken = false;
    fetch(`${origin}/3d_model/monopoly-dice-throws.json`).then((r) => { if (!r.ok) throw new Error("Dice motion unavailable"); return r.json(); })
      .then((data: DiceMotion) => { motion = data; }).catch(() => { broken = true; }).finally(flush);
  }

  return {
    start(from: string, m: { reducedMotion: boolean; deviceMemory?: number }) { origin = from; reduced = m.reducedMotion; level = startLevel(m.deviceMemory); load(); },
    /** 場景檔裡的骰子：三片依序是瓷面、紅點、黑點 */
    model(node: Node, glaze: Glaze[]) {
      node.drawsDeep().forEach((d, i) => { d.mat = glazed(glaze[i]); d.cast = true; d.receive = false; d.bounds = undefined; });
      model = node; flush();
    },
    message(m: DiceMessage) {
      if (m.type === "dice-canvas") tables.set(m.table, { canvas: m.canvas, renderer: null, broken: false, dice: [], draws: [], toss: null, kind: 0, landed: false, seq: 0, ms: 0, before: 0, still: true, playing: false, size: { width: 0, height: 0, dpr: 1 } });
      else if (m.type === "dice-throw") toss(m);
      else {
        const t = tables.get(m.table);
        if (!t) return;
        if (m.type === "dice-stop") { queued.delete(m.table); t.playing = false; t.dice = []; t.draws = []; t.toss = null; return; } // 畫面留著：下一次就從這裡拋起來
        const q = queued.get(m.table);
        if (q) Object.assign(q, { width: m.width, height: m.height, dpr: m.dpr });
        t.size = { width: m.width, height: m.height, dpr: m.dpr };
        if (t.dice.length) { resize(t); draw(m.table, t, performance.now()); }
      }
    },
  };
}
