// 自己引擎的 shader。三色平塗（toon）照 components/cannon/toon.js 一字一字搬過來，陰影照 three.js r183 的 PCF：
// 顏色都在線性空間算，最後才轉 sRGB；陰影圖畫背面（three.js 對單面材質的做法），取樣 5 點 Vogel disk＋IGN 旋轉。
// 頂點是壓過的：位置 16 位元（照形狀外框還原）、法線八面體 8 位元 x2。

export const DECODE = /* glsl */ `
in vec4 aPos;
in vec2 aNor;
/** 頂點色（three.js 的 vertexColors，首頁的小人、羊）：存成 sRGB 的 u8，沒有的形狀是常數白 */
in vec3 aColor;
/** 貼圖座標（有貼圖的形狀才有） */
in vec2 aUv;
#ifdef INSTANCED
in mat4 aInst;
in vec3 aInstColor;
#endif
#ifdef BATCH
/** 一次畫很多物件（batch.ts）：每個物件的參數在 uRows 的一列，main 一開始先 loadRow() */
in float aRow;
uniform highp sampler2D uRows;
vec3 uQMin, uQScale;
mat4 uModel;
vec4 rowAt(int k) { return texelFetch(uRows, ivec2(k, int(aRow)), 0); }
void loadRow() {
  uModel = mat4(rowAt(0), rowAt(1), rowAt(2), rowAt(3));
  if (rowAt(13).w > 0.5) uModel = uModel * mat4(rowAt(14), rowAt(15), rowAt(16), rowAt(17)); // 重複擺放的
  uQMin = rowAt(4).xyz;
  uQScale = rowAt(5).xyz;
}
#else
uniform vec3 uQMin, uQScale;
uniform mat4 uModel;
#endif
vec3 octDecode(vec2 e) {
  vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
  return normalize(n);
}
mat4 modelOf() {
  #ifdef INSTANCED
    return uModel * aInst;
  #else
    return uModel;
  #endif
}
`;

/** 陰影取樣（three.js r183 的 PCF：5 點 Vogel disk＋IGN 旋轉），toon 與 Lambert 共用 */
export const SHADOW = /* glsl */ `
uniform sampler2DShadow uShadowMap; uniform vec2 uShadowMapSize; uniform float uShadowBias, uShadowRadius;
#if !defined(BATCH) || defined(ALIKE)
uniform float uReceive;
#endif
uniform mat4 uShadowMatrix; uniform float uNormalBias;
const float PI2 = 6.283185307179586;
float interleavedGradientNoise(vec2 position) { return fract(52.9829189 * fract(dot(position, vec2(0.06711056, 0.00583715)))); }
vec2 vogelDiskSample(int sampleIndex, int samplesCount, float phi) {
  float r = sqrt((float(sampleIndex) + 0.5) / float(samplesCount));
  float theta = float(sampleIndex) * 2.399963229728653 + phi;
  return vec2(cos(theta), sin(theta)) * r;
}
float getShadowMask(vec4 shadowCoord) {
  if (uReceive < 0.5) return 1.0;
  shadowCoord.xyz /= shadowCoord.w;
  shadowCoord.z += uShadowBias;
  bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
  if (!(inFrustum && shadowCoord.z <= 1.0)) return 1.0;
  vec2 texelSize = vec2(1.0) / uShadowMapSize;
  float radius = uShadowRadius * texelSize.x;
  float phi = interleavedGradientNoise(gl_FragCoord.xy) * PI2;
  float shadow = 0.0;
  for (int i = 0; i < 5; i++) shadow += texture(uShadowMap, vec3(shadowCoord.xy + vogelDiskSample(i, 5, phi) * radius, shadowCoord.z));
  return shadow * 0.2;
}
`;

export const TOON_VS = /* glsl */ `#version 300 es
precision highp float;
${DECODE}
uniform mat4 uView, uProj, uShadowMatrix;
uniform vec3 uCameraPos;
uniform float uNormalBias;
out vec3 vNw; out vec3 vW; out vec3 vTint; out vec4 vShadowCoord;
/** PLAIN：沒有磚紋、窗格、裂痕、格紋的素色（batch.ts 的 isPlain），用不到的都不算 */
#ifndef PLAIN
out vec3 vP; out vec3 vRay;
#endif
/** ALIKE：整串都是同一個材質（首頁的人與羊），材質照舊用 uniform；每個頂點少帶 16 個數字，頂點又多又小時差很多 */
#if defined(BATCH) && !defined(ALIKE)
flat out vec4 vM0, vM1, vM2, vM6;
#ifndef PLAIN
flat out vec4 vM3, vM4, vM5;
#endif
#endif
void main() {
  #ifdef BATCH
    loadRow();
    #ifndef ALIKE
    vM0 = rowAt(6); vM1 = rowAt(7); vM2 = rowAt(8);
    #ifndef PLAIN
      vM3 = rowAt(9); vM4 = rowAt(10); vM5 = rowAt(11);
    #endif
    vec4 more = rowAt(12);
    vM6 = vec4(more.z, rowAt(5).w, more.x, more.y);
    #endif
  #endif
  vec3 position = uQMin + aPos.xyz * uQScale;
  mat4 m = modelOf();
  vec4 worldPosition = m * vec4(position, 1.0);
  vW = worldPosition.xyz;
  #ifndef PLAIN
    vP = position;
    vRay = position - (inverse(m) * vec4(uCameraPos, 1.0)).xyz;
  #endif
  #ifdef FLAT
    vNw = vec3(0.0); // 平面形狀：法線在 fragment 用三角形自己算
  #else
    vNw = normalize(mat3(m) * octDecode(aNor));
  #endif
  vTint = vec3(1.0);
  #ifdef INSTANCED
    vTint = aInstColor;
  #endif
  #ifdef BATCH
    vTint = rowAt(13).xyz; // 重複擺放的顏色，其他是白
  #endif
  vTint *= pow(aColor, vec3(2.2));
  gl_Position = uProj * uView * worldPosition;
  // three.js：沿世界法線往外推 normalBias 再算陰影座標，避免表面自己遮自己
  vShadowCoord = uShadowMatrix * (worldPosition + vec4(vNw * uNormalBias, 0.0));
}`;

export const TOON_FS = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2DShadow;
uniform vec3 uSideRight, uShadow;
#ifdef HAZE
/** 遠景化進紙色：鏡頭對焦在多遠的地方 */
uniform vec3 uCameraPos; uniform float uFocus;
#endif
#if defined(BATCH) && !defined(ALIKE)
// 材質跟著物件走：順序照 batch.ts 的 writeRow
flat in vec4 vM0, vM1, vM2, vM6;
#ifndef PLAIN
flat in vec4 vM3, vM4, vM5;
#endif
#define uTop vM0.xyz
#define uAO vM0.w
#define uLeft vM1.xyz
#define uAOBase vM1.w
#define uRight vM2.xyz
#define uCrack vM2.w
#define uPane vM3.xyz
#define uDepth vM3.w
#define uHole vM4.xyz
#define uShade vM6.x
#define uChecker vM5
#define uBrick vM4.w
#define uReceive vM6.y
#define uTint vM6.z
#define uFlash vM6.w
#else
uniform vec3 uTop, uLeft, uRight; uniform float uBrick, uAO, uAOBase, uCrack, uShade, uTint;
uniform vec3 uPane, uHole; uniform float uDepth;
/** 草地的格網（three.js 版的 CHECKER_TOP）：顏色＋格子大小，大小 0 是沒有 */
uniform vec4 uChecker;
#ifdef HAZE
/** 受擊閃白（0–1） */
uniform float uFlash;
#endif
#endif
in vec3 vNw; in vec3 vW; in vec3 vTint; in vec4 vShadowCoord;
out vec4 fragColor;
#ifndef PLAIN
in vec3 vP; in vec3 vRay;
float paneSd(vec2 q){ vec2 d = abs(q) - uPane.xy + uPane.z; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - uPane.z; }
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
#endif
${SHADOW}
vec3 sRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
void main(){
  #ifdef FLAT
    // 每個面一個法線：場景檔不存法線、頂點照位置共用，檔案小三分之二。螢幕上相鄰兩點的位置差做外積就是面的法線（朝鏡頭）
    vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
    vec4 shadowCoord = uShadowMatrix * vec4(vW + n * uNormalBias, 1.0);
  #else
    vec3 n = normalize(vNw);
    vec4 shadowCoord = vShadowCoord;
  #endif
  vec3 col = n.y > 0.55 ? uTop : (dot(n, uSideRight) < -0.05 ? uLeft : uRight);
  #ifndef PLAIN
  if (uChecker.w > 0.0) {
    vec2 cell = floor(vW.xz / uChecker.w);
    if (n.y > 0.55 && mod(cell.x + cell.y, 2.0) > 0.5) col = uChecker.rgb;
  }
  bool side = abs(n.y) < 0.55;
  vec2 fuv = abs(n.x) > abs(n.z) ? vec2(vW.z, vW.y) : vec2(vW.x, vW.y);
  if (uBrick > 0.5 && side) {
    vec2 uv = fuv * vec2(2.1, 4.3);
    uv.y += 0.16 * sin(uv.y * 1.9 + 0.7);
    float row = floor(uv.y);
    uv.x += h21(vec2(row, 3.7)) * 2.0;
    uv.x += 0.34 * sin(uv.x * 1.7 + row * 2.3);
    vec2 id = floor(uv), f = fract(uv);
    float pick = h21(id), patchy = h21(floor(id / vec2(3.0, 2.0)) + 9.1);
    if (pick + patchy * 0.6 > 0.95) {
      vec2 q = f / vec2(2.1, 4.3);
      float x0 = 0.045, x1 = 0.44, y0 = 0.024, R = 0.055, yt = (0.5 + 0.4 * pick) / 4.3;
      float d = q.x < x1 - R ? length(vec2(max(x0 - q.x, 0.0), q.y - y0))
        : q.y < y0 + R ? abs(length(q - vec2(x1 - R, y0 + R)) - R)
        : length(vec2(q.x - x1, max(q.y - yt, 0.0)));
      float l = 1.0 - smoothstep(0.012, 0.022, d);
      col *= 1.0 - 0.04 * step(0.6, h21(id + 4.2));
      col = mix(col, col * 0.82, l);
    }
  }
  if (uPane.x > 0.0) {
    if (paneSd(vP.zy) > 0.0) discard;
    vec3 rd = normalize(vRay);
    vec2 q = vP.zy + rd.zy * (uDepth / max(-rd.x, 0.25));
    col = uHole;
    if (paneSd(q) > 0.0) {
      vec2 out2 = normalize(max(abs(q) - uPane.xy + uPane.z, 0.0) * sign(q));
      col = out2.y < -0.6 ? uLeft : uRight * (out2.y > 0.6 ? 0.55 : 0.72);
    }
  }
  float crack = uTint > 0.5 ? 0.0 : max(uCrack, 1.0 - vTint.b);
  if (crack > 0.01 && side) {
    vec2 c = fuv * vec2(1.6, 1.15);
    float zig = c.x + 0.22 * sin(c.y * 8.0 + floor(c.x) * 3.1) + 0.07 * sin(c.y * 21.0 + floor(c.x));
    float ln = abs(fract(zig) - 0.5);
    float id = h21(vec2(floor(zig), floor(c.y)));
    float w = 0.018 + 0.02 * crack;
    if (id < crack && ln < w && fract(c.y) > 0.12) col *= 0.55;
  }
  #endif
  if (uAO > 0.5) col *= mix(0.78, 1.0, smoothstep(uAOBase, uAOBase + 1.0, vW.y));
  if (uShade > 0.5) { float sh = getShadowMask(shadowCoord); col = mix(col * uShadow, col, sh); }
  fragColor = vec4(sRGB(uTint > 0.5 ? col * vTint : col * vTint.r), 1.0);
  #ifdef HAZE
    float haze = smoothstep(1.0, 24.0, distance(uCameraPos, vW) - uFocus) * (1.0 - smoothstep(12.0, 48.0, uFocus));
    fragColor.rgb = mix(mix(fragColor.rgb, vec3(1.0, 0.93, 0.78), haze * 0.45), vec3(1.0), uFlash);
  #endif
}`;

export const BASIC_VS = /* glsl */ `#version 300 es
precision highp float;
${DECODE}
uniform mat4 uView, uProj;
invariant gl_Position; // 先寫深度、再用 glassMat 畫同一個形狀：不加的話編譯器各自重排算式，深度差一點，玻璃就破洞
#ifdef TINT
out vec3 vTint;
#endif
void main() {
  #ifdef TINT
    vTint = pow(aColor, vec3(2.2));
    #ifdef INSTANCED
      vTint *= aInstColor;
    #endif
  #endif
  gl_Position = uProj * uView * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0);
}`;

export const BASIC_VS_UV = /* glsl */ `#version 300 es
precision highp float;
${DECODE}
uniform mat4 uView, uProj;
out vec2 vUv;
void main() {
  vec3 position = uQMin + aPos.xyz * uQScale;
  #ifdef UV
    vUv = aUv; // 形狀自己帶的貼圖座標（首頁的棋子、紙籤）
  #else
    vUv = position.xy + 0.5; // 平面是 xy 上的 -0.5..0.5（城堡戰的魔法陣）
  #endif
  gl_Position = uProj * uView * modelOf() * vec4(position, 1.0);
}`;

/** 純色（three.js 的 MeshBasicMaterial）：可以半透明；MAP 時乘上貼圖（貼圖本來就是 sRGB，解碼再編碼等於原樣） */
export const BASIC_FS = /* glsl */ `#version 300 es
precision highp float;
uniform vec3 uColor;
uniform float uOpacity;
#ifdef MAP
uniform sampler2D uMap;
in vec2 vUv;
#endif
#ifdef ALPHATEST
uniform float uAlphaTest;
#endif
#ifdef TINT
in vec3 vTint;
#endif
out vec4 fragColor;
vec3 sRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
void main() {
  #ifdef TINT
    fragColor = vec4(sRGB(uColor * vTint), uOpacity);
  #elif defined(MAP)
    vec4 t = texture(uMap, vUv);
    #ifdef ALPHATEST
      if (t.a * uOpacity < uAlphaTest) discard;
      t.a = 1.0;
    #endif
    #ifdef OPAQUE
      t.a = 1.0;
    #endif
    #ifdef SLOT
      fragColor = vec4(sRGB(t.rgb * uColor), t.a * uOpacity); // SRGB8_ALPHA8 的貼圖：取出來就是線性的
    #else
    fragColor = vec4(t.rgb * sRGB(uColor), t.a * uOpacity);
    #endif
  #else
    fragColor = vec4(sRGB(uColor), uOpacity);
  #endif
}`;

/** 陰影圖：只要深度 */
export const DEPTH_VS = /* glsl */ `#version 300 es
precision highp float;
${DECODE}
uniform mat4 uLightViewProj;
void main() {
  #ifdef BATCH
    loadRow();
  #endif
  gl_Position = uLightViewProj * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0);
}`;

export const DEPTH_FS = /* glsl */ `#version 300 es
precision mediump float;
void main() {}`;

/** 同上，照貼圖的透明度挖空（alphaTest 的材質） */
export const DEPTH_VS_UV = /* glsl */ `#version 300 es
precision highp float;
${DECODE}
uniform mat4 uLightViewProj;
out vec2 vUv;
void main() { vUv = aUv; gl_Position = uLightViewProj * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0); }`;
export const DEPTH_FS_UV = /* glsl */ `#version 300 es
precision mediump float;
uniform sampler2D uMap; uniform float uAlphaTest, uOpacity;
in vec2 vUv;
void main() { if (texture(uMap, vUv).a * uOpacity < uAlphaTest) discard; }`;

/** three.js 的 MeshLambertMaterial：半球光＋太陽（會被陰影擋），可以有貼圖（sRGB）、重複擺放的顏色、半透明。
 * SCENIC（renderer.setScenic）：有顏色的太陽、沒有陰影的補光、照距離化進天空的霧；CHECKER：照世界座標鋪的兩色棋盤格 */
export const LAMBERT_VS = /* glsl */ `#version 300 es
precision highp float;
${DECODE}
uniform mat4 uView, uProj, uShadowMatrix;
uniform float uNormalBias;
out vec3 vNw; out vec3 vW; out vec3 vTint; out vec2 vUv; out vec4 vShadowCoord;
#ifdef LAYERS
/** 每一份用貼圖陣列的第幾張（pool.ts） */
uniform int uLayerOf[LAYERS]; flat out int vLayer;
#endif
#ifdef SCENIC
out float vDepth;
#endif
void main() {
  vec3 position = uQMin + aPos.xyz * uQScale;
  mat4 m = modelOf();
  vec4 worldPosition = m * vec4(position, 1.0);
  vW = worldPosition.xyz;
  #ifdef FLAT
    vNw = vec3(0.0);
  #else
    vNw = normalize(mat3(m) * octDecode(aNor));
  #endif
  vTint = vec3(1.0);
  #ifdef INSTANCED
    vTint = aInstColor;
  #endif
  vTint *= pow(aColor, vec3(2.2));
  vUv = aUv;
  #ifdef LAYERS
    vLayer = uLayerOf[gl_InstanceID];
  #endif
  gl_Position = uProj * uView * worldPosition;
  #ifdef SCENIC
    vDepth = -(uView * worldPosition).z;
  #endif
  vShadowCoord = uShadowMatrix * (worldPosition + vec4(vNw * uNormalBias, 0.0));
}`;

export const LAMBERT_FS = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2DShadow;
precision lowp sampler2DArray;
uniform vec3 uColor; uniform float uOpacity;
uniform vec3 uSky, uGround, uSunDir; uniform float uHemi, uSun;
#ifdef LAYERS
uniform sampler2DArray uMap; flat in int vLayer;
#elif defined(MAP)
uniform sampler2D uMap;
#endif
#ifdef SCENIC
uniform vec3 uSunColor, uFillDir, uFillColor, uFog; uniform vec2 uFogRange;
in float vDepth;
#endif
#ifdef CHECKER
uniform vec3 uChecker, uCell;
#endif
${SHADOW}
in vec3 vNw; in vec3 vW; in vec3 vTint; in vec2 vUv; in vec4 vShadowCoord;
out vec4 fragColor;
vec3 sRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
vec3 linear(vec3 c) { return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, vec3(lessThanEqual(c, vec3(0.04045)))); }
void main() {
  #ifdef FLAT
    vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
    vec4 shadowCoord = uShadowMatrix * vec4(vW + n * uNormalBias, 1.0);
  #else
    vec3 n = normalize(vNw);
    if (!gl_FrontFacing) n = -n;
    vec4 shadowCoord = vShadowCoord;
  #endif
  vec4 base = vec4(uColor * vTint, uOpacity);
  #ifdef MAP
    #ifdef LAYERS
    vec4 t = texture(uMap, vec3(vUv, vLayer));
    #else
    vec4 t = texture(uMap, vUv);
    #endif
    #ifdef SLOT
      base *= t; // SRGB8_ALPHA8 的貼圖：取出來就是線性的
    #else
    base *= vec4(linear(t.rgb), t.a);
    #endif
  #endif
  #ifdef CHECKER
    vec2 cell = floor((vW.xz - uCell.yz) / uCell.x);
    if (mod(cell.x + cell.y, 2.0) > 0.5) base.rgb = uChecker;
  #endif
  // three.js（r155 之後）：反射 = 顏色 / π ×（半球光 + 太陽 × cosθ × 陰影）
  #ifdef SCENIC
    vec3 irradiance = mix(uGround, uSky, 0.5 * n.y + 0.5) * uHemi + uSunColor * (max(dot(n, uSunDir), 0.0) * uSun * getShadowMask(shadowCoord)) + uFillColor * max(dot(n, uFillDir), 0.0);
  #else
  vec3 irradiance = mix(uGround, uSky, 0.5 * n.y + 0.5) * uHemi + vec3(max(dot(n, uSunDir), 0.0) * uSun * getShadowMask(shadowCoord));
  #endif
  fragColor = vec4(sRGB(base.rgb * irradiance * 0.3183098861837907), base.a);
  #ifdef SCENIC
    fragColor.rgb = mix(fragColor.rgb, uFog, smoothstep(uFogRange.x, uFogRange.y, vDepth)); // three.js 的霧在轉成 sRGB 之後才混
  #endif
}`;

/** 扭蛋機玻璃罩的邊緣光（components/home/islands/models.js 的 rim）：越斜越亮的白 */
export const RIM_VS = /* glsl */ `#version 300 es
precision highp float;
${DECODE}
uniform mat4 uView, uProj;
out float f;
void main() {
  vec4 p = uView * modelOf() * vec4(uQMin + aPos.xyz * uQScale, 1.0);
  vec3 n = normalize(mat3(uView * modelOf()) * octDecode(aNor));
  f = 1.0 - abs(dot(n, normalize(-p.xyz)));
  gl_Position = uProj * p;
}`;
export const RIM_FS = /* glsl */ `#version 300 es
precision highp float;
in float f;
out vec4 fragColor;
void main() { fragColor = vec4(1.0, 1.0, 1.0, smoothstep(0.62, 0.98, f) * 0.85); }`;
