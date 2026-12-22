// 城堡戰自己的引擎：整個跑在 worker 的 OffscreenCanvas 上（lib/gl/worker-shell.ts 的共用骨架），主執行緒忙著跑 React 也不會卡。
// 打包：node scripts/launcher/build-worker.mjs（輸出 public/launcher/cannon-worker.*.js）
import type { Renderer } from "@/lib/gl/renderer";
import { runWorker, type BaseInit } from "@/lib/gl/worker-shell";
import { createViewport } from "@/lib/gl/viewport";
import { createRig, type Insets } from "./rig";
import { createGame } from "./game";
import { buildScene } from "./scene";

type View = { width: number; height: number; dpr: number; insets: Insets };

let renderer: Renderer | null = null;
let rig: ReturnType<typeof createRig> | null = null;
let statics: ReturnType<typeof buildScene>["draws"] = [];
let game: ReturnType<typeof createGame> | null = null;
let durability = 10;
let pending: "orbit" | "tour" | null = "tour";
// 畫布大小與畫質（記憶體小先降、跑不動再降）：lib/gl/viewport.ts
const viewport = createViewport();

// 鏡頭現在照著框的留白；設定卡收走、題目框升上來時慢慢移到 view.insets，不能一下跳過去
let inset: Insets | null = null;

function size(v: View & { appeared?: boolean }) {
  view = v;
  viewport.size(v);
  // 剛露出來的舞台（手機按開始）與減少動態直接就位
  if (!inset || reducedMotion || v.appeared) inset = { ...v.insets };
  rig?.fit(v.width, v.height, inset);
}

const EDGES = ["top", "right", "bottom", "left"] as const;
function easeInset(dt: number) {
  const goal = view?.insets;
  if (!rig || !view || !goal || !inset || EDGES.every((e) => inset![e] === goal[e])) return;
  const k = 1 - Math.exp(-dt * 4);
  for (const e of EDGES) inset[e] = Math.abs(goal[e] - inset[e]) < 0.5 ? goal[e] : inset[e] + (goal[e] - inset[e]) * k;
  rig.fit(view.width, view.height, inset);
}

// 兩件事各自先做、都好了才開始畫：場景檔（啟動程式一開就下載）、畫布（頁面上出現才交過來）
let buffer: ArrayBuffer | null = null, reducedMotion = false, view: View | null = null;

async function init(m: BaseInit) {
  viewport.start(m);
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
  viewport.shadow(scene.file.light.size);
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
  size(view);
  rig.showcase(pending);
  renderer.checkShaders();
  shell.spin(t0);
  shell.mark("built");
}

let last = 0;
function frame(now: number, r: Renderer) {
  if (!rig || !game) return false;
  viewport.watch(now);
  const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0;
  last = now;
  easeInset(dt);
  game.step(now / 1000, dt);
  const { world, proj } = rig.update(dt);
  r.setCamera(world, proj);
  // 砲彈、碎塊、小人在動：陰影跟著重畫；場景不動時陰影圖整段跳過
  if (game.busy()) r.invalidateShadow();
  r.render(game.draws(statics.slice()));
}

type Message =
  | ({ type: "resize"; appeared?: boolean } & View)
  | { type: "showcase"; mode: "orbit" | "tour" | null }
  | { type: "fire"; id: number; side: number; damage: number; strong: boolean; power: "meteor" | "lightning" | null }
  | { type: "reset"; durability: number }
  | { type: "durability"; durability: number };
const queued: Message[] = [];
function handle(data: Message) {
  if (!game && (data.type === "fire" || data.type === "reset")) { queued.push(data); return; }
  if (data.type === "resize") size(data);
  else if (data.type === "showcase") { pending = data.mode; rig?.showcase(data.mode); }
  else if (data.type === "fire") game?.fire(data.side, data.damage, data.strong, data.power, () => shell.ctx.postMessage({ type: "land", id: data.id }));
  else if (data.type === "reset") { durability = data.durability; game?.reset(data.durability); }
  else if (data.type === "durability") { durability = data.durability; game?.setHp(data.durability); }
}

const shell = runWorker<BaseInit>({
  init,
  size(c, m) {
    view = m as unknown as View;
    viewport.size(view);
    viewport.attach(c, null);
  },
  canvas(r, c) {
    renderer = r;
    viewport.attach(c, r);
    build();
  },
  frame,
  message: (data) => handle(data as unknown as Message),
});
