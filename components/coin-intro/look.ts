// 認識新臺幣的展場長什麼樣子：六套配色的牆、金框與展台的顏色、牆和地板被燈照亮的 shader。
// three.js 版（place.js）與自己的引擎（components/coin-intro-lite/）共用，不引入 three.js。顏色都是線性的 [r, g, b]。
import type { ThemeKey } from "@/components/home/theme-key";
import type { V3 } from "@/lib/gl/math";
import { linear } from "@/lib/gl/toon-color";
import { GILT } from "./layout";

/** 牆的藍、影子乘上去的顏色、衣服：抄自 components/home/islands/themes.js（那份要引入 three.js），lib/coin/intro-look.test.ts 比對 */
export const SEASONS: Record<ThemeKey, { navy: string; shade: V3; people: Record<string, string> }> = {
  spring: { navy: "#19759b", shade: [0.78, 0.77, 0.7], people: { red: "#e9495c", orange: "#ee8f63", yellow: "#fcc749", blue: "#33a2cd", forest: "#3a5f44", cream: "#fdefd2", night: "#4a3028" } },
  summer: { navy: "#3f6fc4", shade: [0.7, 0.77, 0.75], people: { red: "#e2583a", orange: "#f2a52e", yellow: "#f2c14e", blue: "#4a86c9", forest: "#2f7a58", cream: "#fff3dc", night: "#3b4560" } },
  autumn: { navy: "#3b8792", shade: [0.76, 0.78, 0.68], people: { red: "#e46642", orange: "#f08a3c", yellow: "#fcb44e", blue: "#55b3ba", forest: "#35563f", cream: "#fdefd2", night: "#4a3028" } },
  winter: { navy: "#2f6797", shade: [0.72, 0.8, 0.9], people: { red: "#da4a3d", orange: "#f08a4a", yellow: "#f8bd4e", blue: "#4a90bf", forest: "#2f6262", cream: "#fbf3e6", night: "#34404f" } },
  canyon: { navy: "#24777d", shade: [0.82, 0.7, 0.66], people: { red: "#cc4431", orange: "#ee8140", yellow: "#f8b840", blue: "#36a3a3", forest: "#3d6650", cream: "#fff1d8", night: "#45302f" } },
  night: { navy: "#3f6fd0", shade: [0.66, 0.64, 0.86], people: { red: "#f55f4b", orange: "#ff9d5c", yellow: "#ffd069", blue: "#5aa9f2", forest: "#23777f", cream: "#fff0e0", night: "#1f2147" } },
};

const mix = (a: V3, b: V3, k: number) => a.map((x, i) => x + (b[i] - x) * k) as V3;
/** 把顏色壓到指定的亮度：牆在哪一季都一樣深，鈔票才都跳得出來 */
function level(hex: string, y: number) {
  const c = linear(hex), k = y / (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]);
  return c.map((x) => x * k) as V3;
}
export const wallColors = (navy: string) => ({ dark: level(navy, 0.013), bright: mix(level(navy, 0.1), linear("#ffdf9e"), 0.1), skirting: level(navy, 0.03) });
export const FLOOR_COLORS = { dark: level("#8a5a3c", 0.02), bright: level("#d8a272", 0.36) };
/** 看展的人站在暗處，衣服壓暗一階 */
export const dim = (hex: string, navy: string) => mix(linear(hex).map((x) => x * 0.42) as V3, linear(navy), 0.06);
export const PAPER = "#fbf5e8", CARD = "#fffaf0", GLOW = "#fff1c9", IRON = { base: "#2a2f3f", top: "#4b5268", right: "#1d212e" };

const GOLD = ["#6d4516", "#c98f34", "#ffe3a1"].map(linear), ABOVE = [-0.22, 0.8, 0.56].map((x) => x / Math.hypot(-0.22, 0.8, 0.56));
/** 鍍金：這一面越朝上方的光越亮 */
export function gild([x, y, z]: V3): V3 {
  const k = Math.min(1, Math.max(0, x * ABOVE[0] + y * ABOVE[1] + z * ABOVE[2]));
  return k < 0.5 ? mix(GOLD[0], GOLD[1], k * 2) : mix(GOLD[1], GOLD[2], k * 2 - 1);
}
const WHITE = ["#fffdf6", "#efe4d0", "#cfc0a6", "#a8977c"].map(linear);
/** 展台：頂面最亮，往下漸暗。p 以那一塊的中心為原點 */
export const plinth = (p: V3, n: V3): V3 => (n[1] > 0.5 ? WHITE[0] : mix(Math.abs(n[0]) > 0.5 ? WHITE[2] : WHITE[p[1] > 0 ? 0 : 1], WHITE[3], p[1] > 0 ? 0 : 0.35));

/** 斜接的金框：外緣、斜面、平面、往內收的斜面，四邊各自吃到上方的光 */
const PROFILE = [[0, 0], [0, 0.22], [0.13, 0.46], [0.31, 0.46], [0.42, 0.28], [GILT, 0.28], [GILT, 0.08]];
/** 一個三角形三個頂點，不共用 */
export function frameShape(w: number, h: number) {
  const out: number[] = [];
  for (const [ox, oy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) for (let i = 1; i < PROFILE.length; i++) {
    const [d0, z0] = PROFILE[i - 1], [d1, z1] = PROFILE[i];
    const at = (d: number, z: number, s: number) => (ox ? [ox * (w / 2 - d), -ox * s * (h / 2 - d), z] : [oy * s * (w / 2 - d), oy * (h / 2 - d), z]);
    out.push(...[at(d0, z0, -1), at(d1, z1, -1), at(d1, z1, 1), at(d0, z0, -1), at(d1, z1, 1), at(d0, z0, 1)].flat());
  }
  return out;
}

/** 陣列長度寫死在 shader 裡：燈、擋住光的東西各幾個 */
export const WALL_COUNT = { lights: 5, shades: 5 }, FLOOR_COUNT = { lights: 4, shades: 7 };
/**
 * 牆與地板共用：依世界座標算這一點被照得多亮，光圈、光束、畫框的影子都畫在裡面，不另外打燈。
 * 外面給 uniform：uDark、uBright、uOn[]（每盞多亮）、uLight[]（光圈：中心、半寬半高）、uLamp[]（燈口，牆才有）、uShade[]（擋住光的東西）。
 * litAt 收世界座標、回傳線性顏色；grain 加在轉成 sRGB 之後，暗部的漸層才不會一圈一圈。
 */
export const litGLSL = ({ lights, shades }: { lights: number; shades: number }, floor: boolean) => `
uniform vec3 uDark, uBright; uniform float uOn[${lights}]; uniform vec4 uLight[${lights}]; uniform vec4 uShade[${shades}];${floor ? "" : ` uniform vec2 uLamp[${lights}];`}
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float grain(vec2 at){ return (hash(at) - 0.5) / 160.0; }
vec3 litAt(vec3 at){
  vec2 p = ${floor ? "at.xz" : "at.xy"};
  float lit = 0.0;
  for (int i = 0; i < ${lights}; i++) {
    vec4 l = uLight[i];
    float r = length((p - l.xy) / l.zw), pool = smoothstep(1.0, 0.55, r) * (0.7 + 0.3 * exp(-r * r * 2.2));
    ${floor ? "" : `
    // 光束：從燈口往光圈張開，越遠越淡
    vec2 to = l.xy - uLamp[i]; float len = length(to), along = dot(p - uLamp[i], to / len) / len, off = abs(dot(p - uLamp[i], vec2(-to.y, to.x) / len));
    float w = mix(0.3, l.z * 0.86, along);
    float beam = smoothstep(w, w * 0.62, off) * smoothstep(0.0, 0.02, along) * smoothstep(1.0, 0.1, along) * mix(0.62, 0.3, smoothstep(0.0, 0.4, along));
    pool = 1.0 - (1.0 - pool) * (1.0 - beam);`}
    lit = 1.0 - (1.0 - lit) * (1.0 - pool * uOn[i]);
  }
  vec3 col = mix(uDark, uBright, lit);
  ${floor ? `
  // 木地板：一條一條，深淺差一點點，接縫細細一條
  float plank = floor(at.x / 1.9), seam = abs(fract(at.x / 1.9) - 0.5);
  col *= (0.94 + 0.1 * hash(vec2(plank, 3.0))) * (1.0 - 0.28 * smoothstep(0.486, 0.494, seam));` : ""}
  for (int i = 0; i < ${shades}; i++) {
    vec4 s = uShade[i]; vec2 d = abs(p - s.xy) - s.zw;
    float gap = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
    col *= 1.0 - 0.6 * smoothstep(1.1, -0.35, gap);
  }
  return col;
}`;
