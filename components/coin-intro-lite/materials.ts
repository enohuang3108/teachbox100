// 認識新臺幣自己的 shader：被聚光燈照亮的牆與地板（算式在 components/coin-intro/look.ts，跟 three.js 版同一段），與貼照片的面。
import { FLOOR_COUNT, WALL_COUNT, litGLSL } from "@/components/coin-intro/look";
import type { V3 } from "@/lib/gl/math";
import type { CustomMat, TextureSlot } from "@/lib/gl/renderer";
import { DECODE, SHADOW } from "@/lib/gl/shaders";

const HEAD = "#version 300 es\nprecision highp float;";
const SRGB = "vec3 sRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }";

type Lit = { lights: readonly number[][]; lamps?: readonly number[][]; shades: readonly number[][] };
/** 牆（floor 是 false）或地板。aim 換位置、dye 換顏色、on 是每盞燈多亮：都是直接改 uniform */
export function litMat(floor: boolean) {
  const count = floor ? FLOOR_COUNT : WALL_COUNT, uniforms: Record<string, number | number[]> = {};
  for (let i = 0; i < count.lights; i++) uniforms[`uOn[${i}]`] = 0;
  const mat: CustomMat = {
    k: "custom", uniforms,
    vs: `${HEAD}
${DECODE}
uniform mat4 uView, uProj; out vec3 vP;
void main() { vec4 w = modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0); vP = w.xyz; gl_Position = uProj * uView * w; }`,
    fs: `${HEAD}
in vec3 vP; out vec4 fragColor;
${SRGB}
${litGLSL(count, floor)}
void main() { fragColor = vec4(sRGB(litAt(vP)) + grain(gl_FragCoord.xy), 1.0); }`,
  };
  return {
    mat,
    dye({ dark, bright }: { dark: V3; bright: V3 }) { uniforms.uDark = dark; uniforms.uBright = bright; },
    aim({ lights, lamps = [], shades }: Lit) {
      lights.forEach((v, i) => { uniforms[`uLight[${i}]`] = v; });
      lamps.forEach((v, i) => { uniforms[`uLamp[${i}]`] = v; });
      shades.forEach((v, i) => { uniforms[`uShade[${i}]`] = v; });
    },
    on(i: number, k: number) { uniforms[`uOn[${i}]`] = k; },
  };
}

export type PictureMat = CustomMat & { uniforms: { uMap: TextureSlot; uPlain: V3; uShow: number; uShadow: V3 } };
/**
 * 貼照片（或寫了字的牌子）的面：吃影子、不吃光，有透明邊的照片挖空。形狀要帶 uv、面朝自己的 +z。
 * 照片還沒到就是純色 plain，到了把 uShow 從 0 走到 1。shadow 是影子乘上去的顏色，全部共用同一個陣列，換季節只改一次
 */
export const pictureMat = (map: TextureSlot, plain: V3, shadow: V3): PictureMat => ({
  k: "custom", shadow: true, uniforms: { uMap: map, uPlain: plain, uShow: 0, uShadow: shadow },
  vs: `${HEAD}
${DECODE}
uniform mat4 uView, uProj, uShadowMatrix; uniform float uNormalBias; out vec2 vUv; out vec4 vShadowCoord;
void main() {
  mat4 m = modelOf(); vec4 w = m * vec4(uQMin + aPos.xyz * uQScale, 1.0);
  vUv = aUv; gl_Position = uProj * uView * w;
  vShadowCoord = uShadowMatrix * (w + vec4(normalize(mat3(m) * vec3(0.0, 0.0, 1.0)) * uNormalBias, 0.0));
}`,
  fs: `${HEAD}
precision highp sampler2DShadow;
uniform sampler2D uMap; uniform vec3 uPlain, uShadow; uniform float uShow; in vec2 vUv; in vec4 vShadowCoord; out vec4 fragColor;
${SRGB}
${SHADOW}
void main() {
  vec4 t = texture(uMap, vUv);
  if (uShow > 0.0 && t.a < 0.5) discard;
  vec3 c = mix(uPlain, t.rgb, uShow);
  fragColor = vec4(sRGB(mix(c * uShadow, c, getShadowMask(vShadowCoord))), 1.0);
}`,
});
