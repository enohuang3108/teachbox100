// 城堡戰自己的引擎：整個跑在 worker 的 OffscreenCanvas 上（lib/gl/worker-shell.ts 的共用骨架），主執行緒忙著跑 React 也不會卡。
// 打包：node scripts/launcher/build-worker.mjs（輸出 public/launcher/cannon-worker.*.js）
import type { Renderer } from "@/lib/gl/renderer";
import { runWorker, type BaseInit } from "@/lib/gl/worker-shell";
import { LOWEST, pixelRatio, SHADOW_LOW, SLOW_MS, startLevel } from "@/lib/three-quality";
import { createRig, type Insets } from "./rig";
import { createGame } from "./game";
import { buildScene } from "./scene";

type View = { width: number; height: number; dpr: number; insets: Insets };

let renderer: Renderer | null = null;
let rig: ReturnType<typeof createRig> | null = null;
let statics: ReturnType<typeof buildScene>["draws"] = [];
let game: ReturnType<typeof createGame> | null = null;
let durability = 10;
let canvas: OffscreenCanvas;
let level = 0, pending: "orbit" | "tour" | null = "tour";
const cap = 1.5;

function size(width: number, height: number, dpr: number, insets: Insets) {
  current = { width, height, dpr, insets };
  const ratio = pixelRatio({ dpr, cap, width, height, level });
  if (renderer && fullShadow) renderer.setShadowSize(level >= 1 ? Math.min(fullShadow, SHADOW_LOW) : fullShadow);
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  renderer?.setSize(canvas.width, canvas.height);
  rig?.fit(width, height, insets);
}

// 兩件事各自先做、都好了才開始畫：場景檔（啟動程式一開就下載）、畫布（頁面上出現才交過來）
let buffer: ArrayBuffer | null = null, reducedMotion = false, view: View | null = null;

async function init(m: BaseInit) {
  level = startLevel(m.deviceMemory);
  reducedMotion = m.reducedMotion;
  // 場景檔是自己 gzip 過的（伺服器不壓二進位），一邊下載一邊解
  buffer = await new Response((await shell.body(m)).pipeThrough(new DecompressionStream("gzip") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer();
  shell.mark("arrived");
  build();
}

function build() {
  if (!buffer || !renderer || !view || rig) return;
  const t0 = performance.now();
  const scene = buildScene(buffer, renderer);
  fullShadow = scene.file.light.size;
  statics = scene.draws;
  rig = createRig(scene.file.teams.map((t) => Float32Array.from(t.castleParent)), reducedMotion);
  game = createGame(scene.file, scene.f32, rig, {
    reducedMotion,
    events: {
      land: (id) => shell.ctx.postMessage({ type: "land", id }),
      collapsed: (side) => shell.ctx.postMessage({ type: "collapsed", side }),
      flash: (strength) => shell.ctx.postMessage({ type: "flash", strength }),
    },
  });
  game.setHp(durability);
  // 場景還沒好之前收到的開砲、重開，照順序補做
  for (const m of queued.splice(0)) handle(m);
  size(view.width, view.height, view.dpr, view.insets);
  rig.showcase(pending);
  renderer.checkShaders();
  shell.spin(t0);
  shell.mark("built");
}

// 跑不動就降畫質（跟 lib/three-quality.ts 的 createQuality 同一套規則）：記憶體小的裝置一開始就限畫布像素；
// 跑起來平均每格超過 SLOW_MS 再降一階、不升回來，降階時陰影貼圖縮到 SHADOW_LOW。效能好的裝置不受影響
let warm = 0, spent = 0, counted = 0, lastFrame = 0, fullShadow = 0;
function watchSpeed(now: number) {
  if (level >= LOWEST || !view || !renderer) return;
  const ms = lastFrame ? now - lastFrame : 0;
  lastFrame = now;
  if (!ms) return;
  if (warm < 1200) { warm += ms; return; }
  spent += ms; counted++;
  if (spent < 1500) return;
  const average = spent / counted;
  spent = 0; counted = 0;
  if (average <= SLOW_MS) return;
  level++; warm = 0;
  size(current.width, current.height, current.dpr, current.insets);
}
let current: View = { width: 1, height: 1, dpr: 1, insets: { top: 0, right: 0, bottom: 0, left: 0 } };

let last = 0;
function frame(now: number, r: Renderer) {
  if (!rig || !game) return false;
  watchSpeed(now);
  const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0;
  last = now;
  game.step(now / 1000, dt);
  const { world, proj } = rig.update(dt);
  r.setCamera(world, proj);
  // 砲彈、碎塊、小人在動：陰影跟著重畫；場景不動時陰影圖整段跳過
  if (game.busy()) r.invalidateShadow();
  r.render(game.draws(statics.slice()));
}

type Message =
  | ({ type: "resize" } & View)
  | { type: "showcase"; mode: "orbit" | "tour" | null }
  | { type: "fire"; id: number; side: number; damage: number; strong: boolean; power: "meteor" | "lightning" | null }
  | { type: "reset"; durability: number }
  | { type: "durability"; durability: number };
const queued: Message[] = [];
function handle(data: Message) {
  if (!game && (data.type === "fire" || data.type === "reset")) { queued.push(data); return; }
  if (data.type === "resize") size(data.width, data.height, data.dpr, data.insets);
  else if (data.type === "showcase") { pending = data.mode; rig?.showcase(data.mode); }
  else if (data.type === "fire") game?.fire(data.side, data.damage, data.strong, data.power, () => shell.ctx.postMessage({ type: "land", id: data.id }));
  else if (data.type === "reset") { durability = data.durability; game?.reset(data.durability); }
  else if (data.type === "durability") { durability = data.durability; game?.setHp(data.durability); }
}

const shell = runWorker<BaseInit>({
  init,
  canvas(r, c, m) {
    renderer = r;
    canvas = c;
    view = m as unknown as View;
    build();
  },
  frame,
  message: (data) => handle(data as unknown as Message),
});
