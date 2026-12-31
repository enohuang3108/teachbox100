// 鋪軌大作戰自己的引擎：跑在 worker 的 OffscreenCanvas 上。沒有場景檔，所以直接用 worker-shell.ts，不經過 stage.ts。
// 造型（models.ts）、動畫與運鏡（director.ts）跟 three.js 版是同一份，這裡只有光、天空、地面與鏡頭怎麼交給渲染器。
// 打包：node scripts/launcher/build-worker.mjs rail-rush
import { PLAY_CAMERA, SUN, createDirector, type Body, type Chip, type Director, type Layout, type Plant, type Tool } from "@/components/rail-rush/director";
import { LOOK, PUFF, trainModel, type Part } from "@/components/rail-rush/models";
import { eyeOf, lens } from "@/components/rail-rush/shots";
import type { Work } from "@/components/rail-rush/RailScene";
import type { Scene } from "@/components/rail-rush/view";
import type { Theme } from "@/components/rail-rush/themes";
import type { Vec } from "@/components/rail-rush/vec";
import { identity, lookAt, multiply, ortho, perspective, transform, invert, type V3 } from "@/lib/gl/math";
import { quatAxisAngle } from "@/lib/gl/quat";
import type { CustomMat, Draw, Renderer } from "@/lib/gl/renderer";
import { DECODE } from "@/lib/gl/shaders";
import { flatGeo } from "@/lib/gl/shapes";
import { createViewport } from "@/lib/gl/viewport";
import { runWorker, type BaseInit } from "@/lib/gl/worker-shell";
import type { Game } from "@/lib/rail-rush/game";
import { Prop, clearRocks, draws, linear } from "./props";

const LEVEL = [0, 0, 0, 1] as [number, number, number, number];
const times = (c: V3, k: number) => c.map((x) => x * k) as V3;

// ---------- 地面與天空 ----------
/** 200×200 的平面，照世界座標畫兩色棋盤格；格線跟地圖格對齊（直向差半格） */
const ground: Draw = {
  geo: { ...flatGeo([-100, 0, -99.5, -100, 0, 100.5, 100, 0, 100.5, -100, 0, -99.5, 100, 0, 100.5, 100, 0, -99.5]), flat: false },
  mat: { k: "lambert", color: linear(LOOK.ground.dark), checker: { color: linear(LOOK.ground.light), cell: [1, 0, 0.5] } },
  model: identity(), cast: false, receive: true,
};
ground.geo.arrays!.nor = new Int8Array(Array.from({ length: 6 }, () => [0, 127]).flat());
/** 整個畫面的漸層：四個顏色由下往上（three.js 版是 1×4 的貼圖，在線性空間內插），uShift 讓淡色對齊地平線 */
const skyMat: CustomMat = {
  k: "custom",
  vs: `#version 300 es
precision highp float;
${DECODE}
out float vY;
void main() { vec2 p = (uQMin + aPos.xyz * uQScale).xy; vY = p.y * 0.5 + 0.5; gl_Position = vec4(p, 0.9999999, 1.0); }`,
  fs: `#version 300 es
precision highp float;
uniform vec3 uA, uB, uC, uD; uniform float uShift;
in float vY; out vec4 fragColor;
vec3 sRGB(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
void main() {
  float t = clamp((vY + uShift) * 4.0 - 0.5, 0.0, 3.0);
  fragColor = vec4(sRGB(mix(mix(mix(uA, uB, min(t, 1.0)), uC, clamp(t - 1.0, 0.0, 1.0)), uD, clamp(t - 2.0, 0.0, 1.0))), 1.0);
}`,
  uniforms: { ...Object.fromEntries(LOOK.sky.map((c, i) => [`u${"ABCD"[i]}`, linear(c)])), uShift: 0 },
};
const sky: Draw = { geo: flatGeo([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), mat: skyMat, model: identity(), cast: false, receive: false };
/** 霧的顏色是 sRGB */
const srgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as V3;
let fogColor = srgb(LOOK.sky[0]);

// ---------- 導演說什麼東西出現、消失 ----------
const plants = new Map<Plant, Prop>(), props = new Map<Body, Prop>(), chips = new Map<Chip, Prop>(), tools = new Map<Tool, Prop>(), rails: Prop[] = [];
let fixed: Prop[] = [];
const put = (parts: Part[], position?: Vec) => { const p = new Prop(parts); p.place(position?.toArray() ?? [0, 0, 0], LEVEL, 1); return p; };
const host = {
  clear() {
    for (const p of [...plants.values(), ...props.values(), ...rails, ...fixed]) p.remove();
    plants.clear(); props.clear(); rails.length = 0; fixed = [];
    clearRocks();
  },
  theme(t: Theme) {
    Object.assign(ground.mat, { color: linear(t.ground.dark), checker: { color: linear(t.ground.light), cell: [1, 0, 0.5] } });
    t.sky.forEach((c, i) => { skyMat.uniforms[`u${"ABCD"[i]}`] = linear(c); });
    fogColor = srgb(t.sky[0]);
  },
  // 工具不投影：同時可能有很多把一直在動
  tool: (t: Tool, parts: Part[]) => void tools.set(t, new Prop(parts, false)),
  untool(t: Tool) { tools.get(t)?.remove(); tools.delete(t); },
  plant: (p: Plant, parts: Part[]) => void plants.set(p, new Prop(parts)),
  unplant(p: Plant) { plants.get(p)?.remove(); plants.delete(p); },
  prop: (b: Body, parts: Part[], cast: boolean) => void props.set(b, new Prop(parts, cast)),
  fixed: (parts: Part[], position: Vec) => void fixed.push(put(parts, position)),
  rail: (parts: Part[]) => void rails.push(put(parts)),
  trimRails: (n: number) => rails.splice(n).forEach((r) => r.remove()),
  chip: (c: Chip) => void chips.set(c, new Prop([{ shape: { k: "box", size: [c.size, c.size, c.size] }, color: c.color, p: [0, 0, 0], r: [0, 0, 0], s: [1, 1, 1] }])),
  unchip(c: Chip) { chips.get(c)?.remove(); chips.delete(c); },
};
const pose = (p: Prop, b: Body) => p.place(b.position.toArray(), b.quaternion, b.visible ? b.scale : 0);

let director: Director, train: Prop[], puffs: Prop[];
const viewport = createViewport();
/** 按鈕格在畫布裡的位置：React 起來才量得到，先當成鋪滿寬（只有遊戲中的平行鏡頭用得到） */
let play: Layout["play"] | null = null, insets: Layout["insets"] = { top: 0, right: 0, bottom: 0, left: 0 }, laid = "", hidden = false;
function layout() {
  if (hidden && !play) return; // 舞台還沒露出來：跟 three.js 版一樣還沒量過大小，按開始後搖鏡的起點才一樣
  const { width, height } = viewport.current!, next = { width, height, play: play ?? { left: 0, top: 0, width }, insets };
  // 沒變就不要再送：每次都會重算巡禮要收掉哪些樹石
  if (laid !== (laid = JSON.stringify(next))) director.resize(next);
}

// ---------- 每一格 ----------
let sunAt = "";
function frame(now: number, r: Renderer) {
  if (!director || !viewport.current) return false;
  viewport.watch(now);
  layout();
  const shot = director.frame(now);
  for (const [b, p] of plants) pose(p, b);
  for (const [b, p] of tools) pose(p, b);
  for (const [b, p] of props) { pose(p, b); if (b.fade) p.tint(b.fade.to, b.fade.k); }
  train.forEach((p, i) => pose(p, director.train[i]));
  puffs.forEach((p, i) => pose(p, director.puffs[i]));
  for (const [c, p] of chips) p.place(c.position.toArray(), quatAxisAngle([1, 0, 0], c.turn), 1);

  const { center, reach } = director.sun, key = `${center.toArray()}|${reach}`;
  if (key !== sunAt) {
    sunAt = key;
    const tall = reach * SUN.tall;
    r.moveLight({
      position: center.clone().add(SUN.offset).toArray(), target: center.toArray(),
      camera: { left: -reach, right: reach, top: tall, bottom: -tall, near: 0.5, far: 500 }, bias: 0, normalBias: LOOK.sun.normalBias, radius: 1,
    });
  }
  const { fill } = director, { near: fogNear, far: fogFar } = shot ? { near: lens(shot).fogNear, far: lens(shot).fogFar } : { near: 1000, far: 2000 };
  r.setScenic({
    sun: linear(LOOK.sun.color),
    fill: { dir: fill.position.clone().sub(fill.target).normalize().toArray(), color: times(linear(LOOK.fill), fill.intensity) },
    fog: { color: fogColor, near: fogNear, far: fogFar },
  });
  if (shot) {
    const { width, height, x, y } = director.window, { near, far } = lens(shot), size = viewport.current;
    const eye = eyeOf(shot), world = lookAt(identity(), eye.toArray(), shot.look.toArray());
    const proj = perspective(identity(), { fov: shot.fov, aspect: width / height, near, far, view: { fullWidth: width, fullHeight: height, offsetX: x, offsetY: y, width: size.width, height: size.height } });
    r.setCamera(world, proj);
    // 天空的淡色對齊地平線，遠處的霧才接得起來，不會有一條硬邊
    const l = Math.hypot(world[8], world[10]), viewProj = multiply(identity(), proj, invert(identity(), world));
    const horizon = transform(viewProj, [eye.x - (world[8] / l) * 1e4, eye.y, eye.z - (world[10] / l) * 1e4]);
    skyMat.uniforms.uShift = 0.375 - (horizon[1] + 1) / 2;
  } else {
    const { left, right, top, bottom } = director.ortho;
    r.setCamera(lookAt(identity(), PLAY_CAMERA.eye.toArray(), PLAY_CAMERA.look.toArray()), ortho(identity(), left, right, top, bottom, PLAY_CAMERA.near, PLAY_CAMERA.far));
  }
  const { list, shadow } = draws();
  if (shadow) r.invalidateShadow();
  // 天空最後畫：被擋住的地方不用算。平行鏡頭看不到天空
  r.render([...list, ground, ...(shot ? [sky] : [])]);
  shell.complete({ drawCalls: r.drawCalls.last });
}

type Sync = { game: Game; stepMs: number; fresh: boolean; scene: Scene; work: Work[]; paused: boolean };
const shell = runWorker<BaseInit & { game: Game }>({
  init(m) {
    viewport.start(m);
    director = createDirector(host, { reducedMotion: m.reducedMotion, now: () => performance.now() });
    train = trainModel().map((parts) => new Prop(parts));
    puffs = director.puffs.map(() => new Prop([{ shape: { k: "ico", r: PUFF.r }, color: PUFF.color, p: [0, 0, 0], r: [0, 0, 0], s: [1, 1, 1] }], false)); // 煙飄出畫面後地上才不會留一塊沒來由的影子
    // 啟動程式排好的第一張地圖：不等 React 就先畫設定頁
    director.sync(m.game, { stepMs: 1, fresh: true, scene: "ready" });
    shell.mark("built");
  },
  size(c, m) {
    const v = m as unknown as { width: number; height: number; dpr: number; insets?: Layout["insets"]; hidden?: boolean };
    if (v.insets) insets = v.insets;
    hidden = !!v.hidden;
    viewport.size(v);
    viewport.attach(c, null);
  },
  canvas(r, c) {
    r.setLights({ sky: linear(LOOK.hemi.sky), ground: linear(LOOK.hemi.ground), hemi: LOOK.hemi.intensity, sun: LOOK.sun.intensity });
    // 跟第一格要用的一起在背景編
    r.setShadowSize(LOOK.sun.shadow);
    viewport.shadow(LOOK.sun.shadow);
    viewport.attach(c, r);
    r.warm([["FLAT", "SCENIC"], ["INSTANCED", "FLAT", "SCENIC"], ["SCENIC", "CHECKER"]].map((defines) => ({ kind: "lambert" as const, defines })));
    r.warmCustom(skyMat);
  },
  frame,
  message(data) {
    if (data.type === "resize") {
      const v = data as unknown as { width: number; height: number; dpr: number; insets?: Layout["insets"] };
      if (v.insets) insets = v.insets;
      viewport.size(v);
    } else if (data.type === "play") {
      const { left, top, width } = data as unknown as Layout["play"];
      play = { left, top, width };
    } else if (data.type === "sync") {
      const { game, ...next } = data as unknown as Sync;
      director.sync(game, next);
    }
  },
});
