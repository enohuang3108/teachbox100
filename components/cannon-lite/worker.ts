// 城堡戰自己的引擎：整個跑在 worker 的 OffscreenCanvas 上，主執行緒忙著跑 React 也不會卡。
// 一收到畫布就先清一格（畫布才會在頁面第一次上畫面時掛好），趁下載場景檔的空檔讓 GPU 編 shader。
// 打包：node scripts/launcher/build-worker.mjs（輸出 public/launcher/cannon-worker.*.js）
import { createRenderer, type Renderer } from "@/lib/gl/renderer";
import { LOWEST, pixelRatio, SHADOW_LOW, SLOW_MS, startLevel } from "@/lib/three-quality";
import { createRig, type Insets } from "./rig";
import { createGame } from "./game";
import { buildScene } from "./scene";

type Init = {
  type: "init";
  sceneUrl: string;
  reducedMotion: boolean;
  deviceMemory?: number;
  /** 測試用：Chrome 不能對 worker 做 CPU 節流，這裡每段工作後再空轉 (slow-1) 倍的時間 */
  slow?: number;
};
type CanvasMessage = { type: "canvas"; canvas: OffscreenCanvas; width: number; height: number; dpr: number; insets: Insets };
type Message =
  | Init
  | CanvasMessage
  | { type: "resize"; width: number; height: number; dpr: number; insets: Insets }
  | { type: "showcase"; mode: "orbit" | "tour" | null }
  | { type: "fire"; id: number; side: number; damage: number; strong: boolean; power: "meteor" | "lightning" | null }
  | { type: "reset"; durability: number }
  | { type: "durability"; durability: number }
  | { type: "dispose" };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
let renderer: Renderer | null = null;
let rig: ReturnType<typeof createRig> | null = null;
let statics: ReturnType<typeof buildScene>["draws"] = [];
let game: ReturnType<typeof createGame> | null = null;
let durability = 10;
let canvas: OffscreenCanvas;
let slow = 1, level = 0, pending: "orbit" | "tour" | null = "tour", dead = false;
const cap = 1.5;
const marks: Record<string, number> = {};
const mark = (name: string) => (marks[name] = performance.timeOrigin + performance.now());
/** 模擬慢 CPU：從 start 到現在花的時間，再空轉 (slow-1) 倍 */
const spin = (start: number) => { if (slow <= 1) return; const until = performance.now() + (performance.now() - start) * (slow - 1); while (performance.now() < until); };

function size(width: number, height: number, dpr: number, insets: Insets) {
  current = { width, height, dpr, insets };
  const ratio = pixelRatio({ dpr, cap, width, height, level });
  if (renderer && fullShadow) renderer.setShadowSize(level >= 1 ? Math.min(fullShadow, SHADOW_LOW) : fullShadow);
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  renderer?.setSize(canvas.width, canvas.height);
  rig?.fit(width, height, insets);
}

// 兩件事各自先做、都好了才開始畫：場景檔（worker 一開就下載）、畫布（頁面上出現才交過來）
let buffer: ArrayBuffer | null = null, reducedMotion = false, view: CanvasMessage | null = null;

async function init(m: Init) {
  mark("start");
  slow = m.slow ?? 1;
  level = startLevel(m.deviceMemory);
  reducedMotion = m.reducedMotion;
  // 場景檔是自己 gzip 過的（伺服器不壓二進位），一邊下載一邊解
  const res = await fetch(m.sceneUrl, { priority: "high" } as RequestInit);
  buffer = await new Response(res.body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  mark("arrived");
  build();
}

function attach(m: CanvasMessage) {
  const t0 = performance.now();
  mark("canvas");
  canvas = m.canvas;
  view = m;
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return ctx.postMessage({ type: "fail" });
  // 顯示卡中途收走：回報，React 那邊改成沒有場景（開砲當下就算打到），題目照常
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); dead = true; ctx.postMessage({ type: "fail", error: "webglcontextlost" }); });
  // 先清一格：畫布在頁面第一次上畫面時就掛好，之後的每一格不用等主執行緒
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  renderer = createRenderer(gl); // 趁場景檔還在路上，GPU 在背景編 shader
  spin(t0);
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
      land: (id) => ctx.postMessage({ type: "land", id }),
      collapsed: (side) => ctx.postMessage({ type: "collapsed", side }),
      flash: (strength) => ctx.postMessage({ type: "flash", strength }),
    },
  });
  game.setHp(durability);
  // 場景還沒好之前收到的開砲、重開，照順序補做
  for (const m of queued.splice(0)) handle(m);
  size(view.width, view.height, view.dpr, view.insets);
  rig.showcase(pending);
  renderer.checkShaders();
  spin(t0);
  mark("built");
  requestAnimationFrame(frame);
}

let last = 0, first = true, reported = false;
function frame(now: number) {
  if (dead || !renderer || !rig) return;
  try {
    draw(now);
  } catch (error) {
    // 遊戲邏輯出錯：回報一次（React 那邊改成開砲當下就算打到，題目照常），畫面停在這一格
    if (!reported) { reported = true; ctx.postMessage({ type: "fail", error: String((error as Error)?.stack ?? error) }); }
    return;
  }
  requestAnimationFrame(frame);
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
let current = { width: 1, height: 1, dpr: 1, insets: { top: 0, right: 0, bottom: 0, left: 0 } as Insets };

// 量測用：每秒回報這一秒最長的一格、畫了幾格、每格幾次繪製（scripts/perf-play.mjs 讀）
let statAt = 0, statMax = 0, statFrames = 0, prevNow = 0;
function stats(now: number) {
  if (prevNow) statMax = Math.max(statMax, now - prevNow);
  prevNow = now;
  statFrames++;
  if (now - statAt < 1000) return;
  ctx.postMessage({ type: "stats", maxGap: Math.round(statMax), frames: statFrames, draws: renderer?.drawCalls.last ?? 0 });
  statAt = now; statMax = 0; statFrames = 0;
}
function draw(now: number) {
  if (!renderer || !rig) return;
  stats(now);
  watchSpeed(now);
  const t0 = performance.now();
  const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0;
  last = now;
  game!.step(now / 1000, dt);
  const { world, proj } = rig.update(dt);
  renderer.setCamera(world, proj);
  // 砲彈、碎塊、小人在動：陰影跟著重畫；場景不動時陰影圖整段跳過
  if (game!.busy()) renderer.invalidateShadow();
  renderer.render(game!.draws(statics.slice()));
  spin(t0);
  if (first) {
    first = false;
    mark("drawn");
    ctx.postMessage({ type: "drawn", marks, drawCalls: renderer.drawCalls.last });
  }
}

const queued: Message[] = [];
ctx.onmessage = ({ data }: MessageEvent<Message>) => handle(data);
function handle(data: Message) {
  if (!game && (data.type === "fire" || data.type === "reset")) { queued.push(data); return; }
  if (data.type === "init") init(data).catch((error) => ctx.postMessage({ type: "fail", error: String(error) }));
  else if (data.type === "canvas") attach(data);
  else if (data.type === "resize") size(data.width, data.height, data.dpr, data.insets);
  else if (data.type === "showcase") { pending = data.mode; rig?.showcase(data.mode); }
  else if (data.type === "fire") game?.fire(data.side, data.damage, data.strong, data.power, () => ctx.postMessage({ type: "land", id: data.id }));
  else if (data.type === "reset") { durability = data.durability; game?.reset(data.durability); }
  else if (data.type === "durability") { durability = data.durability; game?.setHp(data.durability); }
  else if (data.type === "dispose") { dead = true; renderer?.dispose(); ctx.close(); }
}
