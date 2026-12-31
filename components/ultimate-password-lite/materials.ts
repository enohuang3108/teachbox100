// 終極密碼自己的 shader：照 components/ultimate-password/engine.js 的 ShaderMaterial 與 Sprite 搬過來。
// 只有刻線與光點把顏色轉成 sRGB；光暈與光圈在 three.js 版就沒有轉（直接輸出線性值），這裡也不轉，亮度才一樣。
import type { V3 } from "@/lib/gl/math";
import type { CustomMat } from "@/lib/gl/renderer";
import { DECODE } from "@/lib/gl/shaders";

const HEAD = `#version 300 es
precision highp float;`;
const VS = `${HEAD}
${DECODE}
uniform mat4 uView, uProj;`;
const OUT = `${HEAD}
out vec4 fragColor;
vec3 sRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }`;

const FLAT_VS = `${VS}
out vec2 vXZ;
void main() { vec4 w = modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0); vXZ = w.xz; gl_Position = uProj * uView * w; }`;

/** 刻線：平常是刻痕的深色，破解時從那個洞往外一路亮起來（uFront 是波前走到多遠）。光暈跟著同一道波前，暖色往外暈開 */
export function carveMats({ dark, glow, hot }: { dark: V3; glow: V3; hot: V3 }) {
  const uniforms = { uDark: dark, uGlow: glow, uHot: hot, uOrigin: [0, 0], uFront: -1, uK: 0 };
  const line: CustomMat = {
    k: "custom", uniforms, vs: FLAT_VS,
    fs: `${OUT}
uniform vec3 uDark, uGlow, uHot; uniform vec2 uOrigin; uniform float uFront, uK; in vec2 vXZ;
void main() {
  float d = distance(vXZ, uOrigin);
  float lit = smoothstep(uFront, uFront - 2.5, d) * uK;
  float edge = exp(-pow((d - uFront) / 0.9, 2.0)) * uK;
  fragColor = vec4(sRGB(mix(mix(uDark, uGlow, lit), uHot, edge * 0.85)), 1.0);
}`,
  };
  const halo: CustomMat = {
    k: "custom", uniforms, transparent: true, blend: "add", vs: FLAT_VS,
    fs: `${OUT}
uniform vec3 uGlow; uniform vec2 uOrigin; uniform float uFront, uK; in vec2 vXZ;
void main() {
  float d = distance(vXZ, uOrigin);
  fragColor = vec4(uGlow, smoothstep(uFront, uFront - 2.5, d) * uK * 0.28);
}`,
  };
  return { uniforms, line, halo };
}

/** 還可能的洞外面一圈淡淡的光：亮度放在每個洞的顏色 r，貼著洞緣最亮、往外淡掉 */
export const ringMat = (color: V3) => {
  const uniforms = { uColor: color, uK: 1 };
  const mat: CustomMat = {
    k: "custom", uniforms, transparent: true, blend: "add",
    vs: `${VS}
out vec2 vP; out float vOn;
void main() { vec3 p = uQMin + aPos.xyz * uQScale; vP = p.xz; vOn = aInstColor.r; gl_Position = uProj * uView * modelOf() * vec4(p, 1.0); }`,
    fs: `${OUT}
uniform vec3 uColor; uniform float uK; in vec2 vP; in float vOn;
void main() {
  // 圓角方形的距離，光圈跟著方洞的形狀
  vec2 q = abs(vP);
  float d = pow(pow(q.x, 4.0) + pow(q.y, 4.0), 0.25);
  fragColor = vec4(uColor, exp(-pow((d - 0.56) / 0.13, 2.0)) * step(0.46, d) * vOn * uK);
}`,
  };
  return { uniforms, mat };
};

/** 立石頂的光點（three.js 的 Sprite）：平面永遠正對鏡頭，位置與大小放在擺放矩陣，透明度放在顏色 r */
export const orbMat = (color: V3): CustomMat => ({
  k: "custom", uniforms: { uColor: color, uMap: glowTexture() }, transparent: true, blend: "add",
  vs: `${VS}
out vec2 vUv; out float vA;
void main() {
  vec3 p = uQMin + aPos.xyz * uQScale; mat4 m = modelOf();
  vec4 at = uView * m[3];
  at.xy += p.xy * length(m[0].xyz);
  vUv = p.xy + 0.5; vA = aInstColor.r; gl_Position = uProj * at;
}`,
  fs: `${OUT}
uniform vec3 uColor; uniform sampler2D uMap; in vec2 vUv; in float vA;
void main() { vec4 t = texture(uMap, vUv); fragColor = vec4(sRGB(t.rgb * uColor), t.a * vA); }`,
});

/** 一團中間亮、外圈淡的光 */
function glowTexture() {
  const c = new OffscreenCanvas(64, 64), g = c.getContext("2d")!, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,250,225,1)"); gr.addColorStop(0.35, "rgba(255,215,94,0.6)"); gr.addColorStop(1, "rgba(255,200,80,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return c;
}
