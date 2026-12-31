// 抽籤六頁自己的引擎：跑在 worker 的 OffscreenCanvas 上（lib/gl/stage.ts 的共用舞台）。
// 場景由 three.js 版匯出（scripts/launcher/export-unit.mjs draw）。這裡管鏡頭（數字在 components/draw/layout.ts，兩版共用）、點擊、名牌位置、
// 攤子收起來；每台機器在 machines/ 各一個檔，介面在 machines/types.ts。
// 打包：node scripts/launcher/build-worker.mjs draw
import { blend, flightOf, FOV, goalOf, HALF_FOV, pickMachine, shotOf, SPOTS, sunOf, sways, tagAt, type Frame, type ShotKey } from "@/components/draw/layout";
import type { GachaPhase, ToolKey } from "@/components/draw/types";
import { identity, transform, type M4, type V3 } from "@/lib/gl/math";
import type { Node } from "@/lib/gl/node";
import { orbitCamera, type Insets, type Orbit } from "@/lib/gl/orbit";
import type { Renderer } from "@/lib/gl/renderer";
import { runStage } from "@/lib/gl/stage";
import type { TextureMessage } from "@/lib/gl/texture-feed";
import { createTextureSlots } from "@/lib/gl/texture-slots";
import { diceMachine } from "./machines/dice";
import { clamp, smooth } from "./machines/ease";
import { gachaMachine } from "./machines/gacha";
import { ichibanMachine } from "./machines/ichiban";
import { ladderMachine } from "./machines/ladder";
import type { CameraView, DrawFile, Host, Machine, Tick } from "./machines/types";
import { wheelMachine } from "./machines/wheel";

type View = "island" | ToolKey;
interface Show { view: View; started: boolean; phase: GachaPhase }
const EDGES = ["top", "right", "bottom", "left"] as const, NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

const textures = createTextureSlots();
let shot: ShotKey = "island", from: Orbit | null = null, flyAt = 0, flyMs = 0, pose: Orbit | null = null, insets = NO_INSETS;
let eye: CameraView = { position: [0, 0, 1], world: identity(), far: 1 }, viewProj: M4 = identity(), proj: M4 = identity();
let seed = 0;
let dirty = true, lit = "", stall: Node | null = null, hid = 0, tagsOn = false, hovering = "";

const host: Host = {
  stage: () => stage,
  textures,
  still: () => stage.still,
  camera: () => eye,
  frame,
  post: (message) => stage.shell.ctx.postMessage(message),
  redraw: () => { dirty = true; },
  seed: () => seed,
};
/** 每一格的順序跟 engine.js 的 render 一樣 */
const machines = { wheel: wheelMachine(host), gacha: gachaMachine(host), dice: diceMachine(host), ladder: ladderMachine(host), ichiban: ichibanMachine(host) } satisfies Record<ToolKey, Machine>;
const all = Object.values(machines) as Machine[];

function frame(): Frame { const { width, height } = stage.viewport.current!; return { width, height, free: insets }; }
function fly(ms: number) { from = pose; flyAt = performance.now(); flyMs = stage.still || !pose || stage.settling ? 0 : ms; dirty = true; }
function show({ view, started, phase }: Show) {
  const next = shotOf(view, started, phase);
  if (next === shot) return;
  const ms = flightOf(shot, next); shot = next; fly(ms);
}

/** 影子的範圍：看彈珠台時只算它附近 */
function light() {
  const which = shot === "ladder:play" ? "close" : "wide", { light: base } = stage.file!;
  if (which === lit || !base) return;
  const { position, target, camera } = sunOf(shot);
  if (lit || which === "close") stage.setLight({ ...base, position, target, camera: { ...base.camera, ...camera } });
  lit = which;
}
/** 攤子擋在彈珠台前面，看彈珠台時先收掉 */
function hideStall(dt: number) {
  const away = shot.startsWith("ladder") ? 1 : 0;
  if (!stall || hid === away) return false;
  hid = stage.still ? away : clamp(hid + Math.sign(away - hid) * dt * 2.5);
  stall.visible = hid < 1; stall.scale.setScalar(SPOTS.ichiban.size * Math.max(0.001, 1 - smooth(hid)));
  return true;
}
function aim(now: number) {
  const size = frame(), to = goalOf(shot, now / 1000, stage.still, size, machines.ladder.focus?.() ?? null), k = flyMs ? clamp((now - flyAt) / flyMs) : 1;
  pose = k < 1 && from ? blend(from, to, smooth(k)) : to;
  const cam = orbitCamera(pose, { fov: FOV, near: 2, far: 600, width: size.width, height: size.height });
  eye = { position: [cam.world[12], cam.world[13], cam.world[14]], world: cam.world, far: pose.d }; viewProj = cam.viewProj; proj = cam.proj;
  return k < 1 || (sways(shot) && !stage.still);
}

let busy = false;
const stage = runStage<DrawFile>({
  init(m) { seed = m.seed as number; shot = shotOf(m.view as View, false, "ready"); },
  roles: rolesOf(),
  step(_t, slow, now) {
    const next = stage.insets, moved = EDGES.some((e) => next[e] !== insets[e]);
    if (moved) { insets = next; fly(900); }
    light();
    // three.js 版一格最多算 0.033 秒；這裡要一樣，球與指針才對得上
    const tick: Tick = { now, dt: Math.min(slow, 0.033), shot };
    let acting = false;
    if (stage.loaded) for (const m of all) if (m.step?.(tick)) acting = true;
    if (hideStall(tick.dt)) acting = true;
    const flying = aim(now);
    if (stage.loaded) for (const m of all) if (m.follow?.(tick, eye)) acting = true;
    if (acting) stage.moved();
    busy = dirty || acting || flying || textures.pending; dirty = false;
  },
  busy: () => busy,
  camera(_t, _dt, r: Renderer) { textures.flush(r); r.setCamera(eye.world, proj); },
  after: places,
  message,
});

function rolesOf() {
  const roles: NonNullable<Parameters<typeof runStage<DrawFile>>[0]["roles"]> = {};
  for (const m of all) Object.assign(roles, m.roles);
  const own = roles.stall;
  return { ...roles, stall: (item: Parameters<typeof own>[0], file: DrawFile) => { stall = item.node; return own?.(item, file); } };
}

// ---------- 名牌與拉桿把手：DOM 疊在畫布上，位置變了才傳 ----------
let sent = "";
const screen = (p: V3): [number, number] => { const { width, height } = frame(), [x, y] = transform(viewProj, p); return [((x + 1) * width) / 2, ((1 - y) * height) / 2]; };
function places() {
  const at = tagsOn ? Object.fromEntries((Object.keys(SPOTS) as ToolKey[]).map((key) => [key, screen(tagAt(key, frame()))])) : null, held = shot === "ladder:play" ? machines.ladder.handle?.() : null;
  let lever = null;
  if (held) { const [a, b] = held.lever.map(screen), [m, edge] = held.mouth.map(screen); lever = { left: a[0], top: b[1], width: b[0] - a[0], height: a[1] - b[1], mouthX: m[0], mouthY: m[1], ball: (edge[0] - m[0]) * 2 }; }
  if (!at && !lever) return;
  const key = JSON.stringify([at, lever], (_, v) => (typeof v === "number" ? Math.round(v * 20) / 20 : v));
  if (key === sent) return;
  sent = key; host.post({ type: "places", tags: at, lever });
}

/** 畫布上的一點 → 從鏡頭射出去的視線 */
function rayAt(x: number, y: number): V3 {
  const { width, height } = frame(), sx = ((x / width) * 2 - 1 + proj[8]) / proj[0], sy = (1 - (y / height) * 2 + proj[9]) / proj[5], d = transform(eye.world, [sx, sy, -1], 0), l = Math.hypot(...d);
  return [d[0] / l, d[1] / l, d[2] / l];
}
function message(data: { type: string; [k: string]: unknown }) {
  // 滑過去不用重畫；籤浮起來的那台自己叫 host.redraw()
  if (data.type === "tap" || data.type === "point") {
    if (!pose || !stage.viewport.current) return;
    const { x, y, tickets, mouse } = data as unknown as { x: number; y: number; tickets: boolean; mouse?: boolean };
    const dir = rayAt(x, y), ticket = tickets ? (machines.ichiban.pick?.(eye.position, dir) ?? null) : null, machine = pickMachine(eye.position, dir);
    if (data.type === "tap") return host.post({ type: "tap", machine, ticket });
    if (tickets && mouse) machines.ichiban.lift?.(ticket);
    const now = `${machine}|${ticket}`; if (now === hovering) return;
    hovering = now; return host.post({ type: "hover", machine, ticket });
  }
  dirty = true;
  if (data.type === "texture") return textures.take(data as unknown as TextureMessage);
  if (data.type === "show") return show(data as unknown as Show);
  if (data.type === "tags") { tagsOn = data.on as boolean; sent = ""; return; }
  if (data.type === "lift") return machines.ichiban.lift?.(data.index as number | null);
  const run = all.map((m) => m.on?.[data.type]).find(Boolean) as ((data: unknown) => void) | undefined;
  if (run) stage.whenLoaded(() => { run(data); dirty = true; }, data.type);
}
