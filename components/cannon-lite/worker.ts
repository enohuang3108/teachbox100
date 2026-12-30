// 城堡戰自己的引擎：整個跑在 worker 的 OffscreenCanvas 上（lib/gl/worker-shell.ts 的共用骨架），主執行緒忙著跑 React 也不會卡。
// 打包：node scripts/launcher/build-worker.mjs（輸出 public/launcher/cannon-worker.*.js）
import { runawayGeo } from "@/components/home-lite/folk-parts";
import type { Draw, Geo, Renderer, ToonMat } from "@/lib/gl/renderer";
import { runWorker, type BaseInit } from "@/lib/gl/worker-shell";
import { createViewport } from "@/lib/gl/viewport";
import { createRig, type Insets } from "./rig";
import { createGame } from "./game";
import { streamCannon } from "./scene";

type View = { width: number; height: number; dpr: number; insets: Insets };

let renderer: Renderer | null = null;
let rig: ReturnType<typeof createRig> | null = null;
const statics: Draw[] = [];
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

// 三段，各自等得到就先做：檔頭＋畫布好了 → 架鏡頭、開始畫已經收到的地形；整個檔到齊 → 蓋城堡、開始運鏡
type Scene = Parameters<Parameters<typeof streamCannon>[2]["onHeader"]>[0];
let scene: Scene | null = null, loaded = false, reducedMotion = false, view: View | null = null, moved = false;

async function init(m: BaseInit & { size: number }) {
  viewport.start(m);
  reducedMotion = m.reducedMotion;
  await streamCannon(await shell.body(m), m.size, {
    onHeader(s) { scene = s; shell.mark("header"); stage(); },
    onDraw(draw) { statics.push(draw); moved = true; },
  });
  loaded = true;
  shell.mark("arrived");
  build();
}

function stage() {
  if (!scene || !renderer || !view || rig) return;
  const t0 = performance.now(), { file } = scene;
  renderer.setBody(scene.buffer, scene.bodyAt);
  renderer.setLight(file.light);
  renderer.setLook({ sideRight: file.sideRight, shadowColor: file.shadowColor });
  viewport.shadow(file.light.size);
  rig = createRig(file.teams.map((t) => Float32Array.from(t.castleParent)), reducedMotion);
  size(view);
  shell.spin(t0);
  build();
}

/** 城堡被打時逃跑的小人（首頁那種，縮成一半才不會比城堡的門還高）：開場不用，畫面出來之後才做；全白、乘頂點色、不吃影子 */
const FLAT: ToonMat = { k: "toon", top: [1, 1, 1], left: [1, 1, 1], right: [1, 1, 1], brick: 0, ao: 0, aoBase: 0, crack: 0, shade: 0, tint: 1, pane: [0, 0, 0], hole: [0.07, 0.03, 0.02], depth: 0 };
let shapes: [Geo, Geo] | null = null;
const runner = { get geos() { return (shapes ??= [runawayGeo("#d8432a"), runawayGeo("#2f5fc0")]); }, mat: FLAT, size: 0.5 };

function build() {
  if (!scene || !loaded || !renderer || !rig || game) return;
  const t0 = performance.now();
  game = createGame(scene.file, scene.f32, rig, {
    reducedMotion, runner,
    events: {
      land: (id) => shell.ctx.postMessage({ type: "land", id }),
      collapsed: (side) => shell.ctx.postMessage({ type: "collapsed", side }),
      flash: (strength) => shell.ctx.postMessage({ type: "flash", strength }),
    },
  });
  game.setHp(durability);
  // 場景還沒好之前收到的開砲、重開，照順序補做
  for (const m of queued.splice(0)) handle(m);
  rig.showcase(pending);
  moved = true;
  renderer.checkShaders();
  shell.spin(t0);
  shell.mark("built");
  setTimeout(() => runner.geos, 1000);
}

let last = 0;
function frame(now: number, r: Renderer) {
  if (!rig || !statics.length) return false;
  viewport.watch(now);
  const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0;
  last = now;
  easeInset(dt);
  game?.step(now / 1000, dt);
  const { world, proj } = rig.update(dt);
  r.setCamera(world, proj);
  // 砲彈、碎塊、小人在動，或又收到一份：陰影跟著重畫；場景不動時陰影圖整段跳過
  if (moved || game?.busy()) r.invalidateShadow();
  moved = false;
  r.render(game ? game.draws(statics.slice()) : statics);
  if (game) shell.complete({ drawCalls: r.drawCalls.last });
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
  else if (data.type === "showcase") { pending = data.mode; if (game) rig?.showcase(data.mode); }
  else if (data.type === "fire") game?.fire(data.side, data.damage, data.strong, data.power, () => shell.ctx.postMessage({ type: "land", id: data.id }));
  else if (data.type === "reset") { durability = data.durability; game?.reset(data.durability); }
  else if (data.type === "durability") { durability = data.durability; game?.setHp(data.durability); }
}

const shell = runWorker<BaseInit & { size: number }>({
  batch: true,
  init,
  size(c, m) {
    view = m as unknown as View;
    viewport.size(view);
    viewport.attach(c, null);
  },
  canvas(r, c) {
    renderer = r;
    viewport.attach(c, r);
    stage();
  },
  frame,
  message: (data) => handle(data as unknown as Message),
});
