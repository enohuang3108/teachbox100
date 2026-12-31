// 照 three.js 材質搬過來、好幾個東西會用的 shader（renderer.ts 的 CustomMat）。
// 對照 three.js 的像素比對在 scripts/launcher/check-gl.mjs。
import { transform, type V3 } from "./math";
import type { CustomMat, TextureSlot } from "./renderer";
import { DECODE } from "./shaders";

const HEAD = "#version 300 es\nprecision highp float;";
const SRGB = "vec3 sRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }";

/** 透明塑膠管的玻璃：中間透、邊緣白，左上一道反光（components/draw/ladder-tubes.js 的 glass） */
export const glassMat = (): CustomMat => ({
  k: "custom", transparent: true, uniforms: {},
  vs: `${HEAD}
${DECODE}
uniform mat4 uView, uProj; out vec3 vN, vV;
invariant gl_Position;
void main() { mat4 m = uView * modelOf(); vec4 at = vec4(uQMin + aPos.xyz * uQScale, 1.0); vN = mat3(m) * octDecode(aNor); vV = -(m * at).xyz;
  // 跟 shaders.ts 的 BASIC_VS 一字不差、兩邊都宣告 invariant：先寫深度的那一次算出來的深度才會一模一樣
  gl_Position = uProj * uView * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0); }`,
  fs: `${HEAD}
in vec3 vN, vV; out vec4 fragColor;
${SRGB}
void main() {
  vec3 n = normalize(vN); float rim = 1.0 - abs(dot(n, normalize(vV)));
  float edge = smoothstep(0.42, 0.8, rim), shine = smoothstep(0.9, 0.93, dot(n, normalize(vec3(-0.46, 0.42, 0.78))));
  fragColor = vec4(sRGB(mix(vec3(0.91, 0.97, 1.0), vec3(1.0), max(edge, shine))), max(0.24 + 0.56 * edge, shine * 0.85));
}`,
});

/** 貼圖只露出左邊幾成（uniforms.uReveal，0–1）：撕開多少、獎項就看到多少（components/draw/ticket.js 的 prizeLabel）。形狀要帶 uv */
export const revealMat = (map: TextureSlot): CustomMat & { uniforms: { uMap: TextureSlot; uReveal: number } } => ({
  k: "custom", transparent: true, uniforms: { uMap: map, uReveal: 0 },
  vs: `${HEAD}
${DECODE}
uniform mat4 uView, uProj; out vec2 vUv;
void main() { vUv = aUv; gl_Position = uProj * uView * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0); }`,
  fs: `${HEAD}
uniform sampler2D uMap; uniform float uReveal; in vec2 vUv; out vec4 fragColor;
${SRGB}
void main() { if (vUv.x > uReveal) discard; vec4 t = texture(uMap, vUv); fragColor = vec4(sRGB(t.rgb), t.a); }`,
});

/**
 * 光：半球光（up 是天空那一邊的方向）加兩盞方向光（dir 朝光源、color 已經乘上強度，都是線性），沒有影子。
 * 好幾塊材質共用同一份，換方向（燈跟著鏡頭轉）改陣列裡的數字就好
 */
export interface StudioLights { uUp: V3; uSky: V3; uGround: V3; uKeyDir: V3; uKey: V3; uSunDir: V3; uSun: V3 }
/** 把鏡頭座標的方向轉到世界（燈架跟著鏡頭轉）；world 是鏡頭的世界矩陣 */
export function aimAt(out: V3, world: ArrayLike<number>, dir: V3) { const [x, y, z] = transform(world, dir, 0), l = Math.hypot(x, y, z) || 1; out[0] = x / l; out[1] = y / l; out[2] = z / l; }

/**
 * three.js 的 MeshPhysicalMaterial（GLTFLoader 看到 KHR_materials_specular 就是它；specular 給 1 等於 MeshStandardMaterial）：
 * 不是金屬、沒有環境貼圖、不接影子、兩面都畫。color 是線性的。
 * 沒算 three.js 的多次散射補償：粗糙的紙、specular 0.06 時不到 1/255，亮面材質要用再補
 */
export const physicalMat = ({ color, roughness, specular = 1 }: { color: V3; roughness: number; specular?: number }, lights: StudioLights): CustomMat => ({
  k: "custom", double: true,
  uniforms: { uColor: color, uRoughness: roughness, uSpecular: specular, ...lights },
  vs: `${HEAD}
${DECODE}
uniform mat4 uView, uProj; out vec3 vN, vV;
void main() { mat4 m = uView * modelOf(); vec4 p = m * vec4(uQMin + aPos.xyz * uQScale, 1.0); vN = mat3(m) * octDecode(aNor); vV = -p.xyz; gl_Position = uProj * p; }`,
  fs: `${HEAD}
uniform mat4 uView; uniform vec3 uColor, uUp, uSky, uGround, uKeyDir, uKey, uSunDir, uSun; uniform float uRoughness, uSpecular;
in vec3 vN, vV; out vec4 fragColor;
${SRGB}
const float PI = 3.141592653589793;
vec3 direct(vec3 n, vec3 v, vec3 dir, vec3 light, float a2) {
  vec3 l = normalize(mat3(uView) * dir), h = normalize(l + v);
  float nl = clamp(dot(n, l), 0.0, 1.0), nv = clamp(dot(n, v), 0.0, 1.0), nh = clamp(dot(n, h), 0.0, 1.0), vh = clamp(dot(v, h), 0.0, 1.0);
  float fresnel = exp2((-5.55473 * vh - 6.98316) * vh), F = 0.04 * uSpecular * (1.0 - fresnel) + uSpecular * fresnel;
  float V = 0.5 / max(nl * sqrt(a2 + (1.0 - a2) * nv * nv) + nv * sqrt(a2 + (1.0 - a2) * nl * nl), 1e-6);
  float q = nh * nh * (a2 - 1.0) + 1.0, D = a2 / (PI * q * q);
  return light * nl * (uColor / PI + F * V * D);
}
void main() {
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 dxy = max(abs(dFdx(n)), abs(dFdy(n))), v = normalize(vV);
  float rough = min(max(uRoughness, 0.0525) + max(max(dxy.x, dxy.y), dxy.z), 1.0), a = rough * rough;
  vec3 sky = mix(uGround, uSky, 0.5 * dot(n, normalize(mat3(uView) * uUp)) + 0.5) * uColor / PI;
  fragColor = vec4(sRGB(sky + direct(n, v, uKeyDir, uKey, a * a) + direct(n, v, uSunDir, uSun, a * a)), 1.0);
}`,
});
