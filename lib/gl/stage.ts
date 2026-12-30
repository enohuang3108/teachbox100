// 用匯出場景檔（scripts/launcher/export-unit.mjs）的單元共用的 worker 骨架，建在 worker-shell.ts 上：
// 邊下載邊把場景檔的東西放上舞台、畫布與場景檔都到了才開始畫、每格的順序（補間 → 單元的動畫 → 更新節點 → 鏡頭 → 影子 → 畫）、
// 收到盤面等訊息時場景還沒到齊就先排隊。單元只寫：會動的節點怎麼收（roles）、每格的動畫（step）、鏡頭（camera）、自己的訊息。
import type { Node } from "./node";
import type { Draw, Renderer } from "./renderer";
import { streamScene, type Built, type SceneFile } from "./scene-file";
import { createTweens } from "./tween";
import { createViewport } from "./viewport";
import { runWorker, type BaseInit } from "./worker-shell";
import type { Insets } from "./orbit";

export type StageNode = Extract<Built, { kind: "node" }>;
export interface StageInit extends BaseInit { size: number }
type Message = { type: string; [k: string]: unknown };

export interface StageUnit<F extends SceneFile> {
  /** renderer 的 haze：遠景化進紙色與受擊閃白 */
  haze?: boolean;
  /** renderer 的 bake：沒動的影子留著用，只補會動的。一直有東西在動、陰影每格或每幾格就要更新的單元開 */
  bakeShadow?: boolean;
  /** renderer 的 batch：物件多（幾十個以上）的單元開，一次畫完 */
  batch?: boolean;
  /** 匯出時標了 role 的節點：單元自己記下來。回傳 "hidden" 表示不放上舞台（例如下棋時才複製的範本） */
  roles?: Record<string, (item: StageNode, file: F) => "hidden" | void>;
  /** 收到 init：單元在 unit.ts 的 init() 多帶的欄位從這裡拿（場景檔還沒到） */
  init?(m: StageInit & Record<string, unknown>): void;
  /** 每一格的動畫（場景到齊前也會跑；要等到齊就自己看 stage.loaded）。動到影子就呼叫 stage.moved() */
  step?(t: number, dt: number, now: number): void;
  /** 靜止時不重畫的單元：這一格有沒有東西要畫（在 step 之後問）。場景檔又到了一份、影子要重畫、畫布換大小時不管回什麼都會畫。沒有這個就每格都畫 */
  busy?(): boolean;
  /** 擺鏡頭（renderer.setCamera） */
  camera(t: number, dt: number, r: Renderer): void;
  /** 畫完這一格之後（例如把 3D 位置投影給主執行緒的按鈕） */
  after?(r: Renderer): void;
  /** 單元自己的訊息（resize 由舞台處理） */
  message?(data: Message): void;
}

export function runStage<F extends SceneFile>(unit: StageUnit<F>) {
  const viewport = createViewport();
  const tweens = createTweens();
  const statics: Draw[] = [];
  const roots: { node: Node; parent: Float32Array }[] = [];
  /** 舞台上後來才放的節點（下棋時複製出來的棋）：畫的時候接在 statics 後面 */
  let live: Draw[] = [];
  let file: F | null = null, renderer: Renderer | null = null, insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  let arrived = 0, total = Infinity, shadowMoved = true, last = 0, settleUntil = 0;
  /** 上次畫的時候到了幾份、畫布換過幾次大小 */
  let drawnItems = -1, drawnSize = -1;
  const queued: { key?: string; run: () => void }[] = [];

  function setup() {
    const f = file!, r = renderer!;
    if (f.sideRight) r.setLook({ sideRight: f.sideRight, shadowColor: f.shadowColor! });
    if (f.lights) r.setLights(f.lights);
    if (f.light) { r.setLight(f.light); viewport.shadow(f.light.size); }
  }

  function take(item: Built) {
    if (item.kind === "draw") { statics.push(item.draw); return; }
    const handler = unit.roles?.[item.role];
    item.node.updateWorld(item.parent);
    if (handler?.(item, file!) === "hidden") return;
    statics.push(...item.draws);
    roots.push({ node: item.node, parent: item.parent });
  }

  async function init(m: StageInit) {
    tweens.still = m.reducedMotion;
    viewport.start(m);
    unit.init?.(m as StageInit & Record<string, unknown>);
    await streamScene<F>(await shell.body(m), m.size, {
      onHeader(f) {
        shell.mark("header");
        file = f;
        total = f.items.length;
        if (renderer) setup();
      },
      onItem(item) {
        const t0 = performance.now();
        arrived++;
        take(item);
        if (arrived === 1) shell.mark("first-draw");
        // 最後一份到了就補做排隊的訊息：之後的訊息直接做（init 還在等貼圖解完，不能等它回來才補，順序會反）
        if (arrived === total) for (const q of queued.splice(0)) q.run();
        shell.spin(t0);
      },
    });
    shell.mark("arrived");
  }

  function frame(now: number, r: Renderer) {
    if (!file || !viewport.current || !(statics.length + live.length)) return false;
    viewport.watch(now);
    const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0;
    last = now;
    const t = now / 1000;
    if (tweens.step(now)) shadowMoved = true;
    unit.step?.(t, dt, now);
    if (unit.busy && !unit.busy() && !shadowMoved && drawnItems === arrived && drawnSize === viewport.version) return false;
    drawnItems = arrived; drawnSize = viewport.version;
    for (const root of roots) root.node.updateWorld(root.parent);
    unit.camera(t, dt, r);
    if (shadowMoved) { r.invalidateShadow(); shadowMoved = false; }
    r.render(live.length ? statics.concat(live) : statics);
    unit.after?.(r);
    if (arrived === total) shell.complete({ drawCalls: r.drawCalls.last });
  }

  const shell = runWorker<StageInit>({
    haze: unit.haze,
    bakeShadow: unit.bakeShadow,
    batch: unit.batch,
    init,
    size(c, m) {
      const v = m as unknown as { width: number; height: number; dpr: number; insets?: Insets };
      if (v.insets) insets = v.insets;
      viewport.size(v);
      viewport.attach(c, null);
    },
    canvas(r, c) {
      renderer = r;
      viewport.attach(c, r);
      if (file) setup();
    },
    frame,
    message(data) {
      if (data.type === "resize") {
        const v = data as unknown as { width: number; height: number; dpr: number; insets?: Insets; appeared?: boolean };
        if (v.insets) insets = v.insets;
        if (v.appeared) settleUntil = performance.now() + 400;
        viewport.size(v);
      } else unit.message?.(data);
    },
  });

  const stage = {
    shell,
    viewport,
    tweens,
    get file() { return file; },
    get insets() { return insets; },
    get still() { return tweens.still; },
    /** 藏著的舞台（手機的設定頁）剛露出來：鏡頭直接就位，不從看不到的角度飛過來（three.js 版藏著時不算鏡頭）。題目框的高度晚幾格才量到，所以給 0.4 秒 */
    get settling() { return performance.now() < settleUntil; },
    /** 場景檔全部到齊 */
    get loaded() { return !!file && arrived === total; },
    /** 換投影子的光（大小會變的場景：範圍照場景大小）。畫布還沒到也可以先換 */
    setLight(light: NonNullable<SceneFile["light"]>) { file!.light = light; if (renderer) { renderer.setLight(light); viewport.shadow(light.size); } shadowMoved = true; },
    /** 影子要重畫 */
    moved() { shadowMoved = true; },
    /** 場景到齊才做；還沒到齊先排隊，到齊的當下照順序補做。有 key 的只留最後一個（例如盤面：只要最新的） */
    whenLoaded(run: () => void, key?: string) {
      if (stage.loaded) return run();
      if (key) { const k = queued.findIndex((q) => q.key === key); if (k >= 0) queued.splice(k, 1); }
      queued.push({ key, run });
    },
    /** 放上一個後來才有的節點（例如從範本複製的棋）；parent 是它在場景裡的父矩陣 */
    spawn(node: Node, parent: Float32Array) {
      const draws = node.drawsDeep();
      live.push(...draws);
      roots.push({ node, parent });
      return draws;
    },
    /** 收掉 spawn 放上的節點 */
    despawn(node: Node, draws: Draw[]) {
      const gone = new Set(draws);
      live = live.filter((d) => !gone.has(d));
      const k = roots.findIndex((r) => r.node === node);
      if (k >= 0) roots.splice(k, 1);
    },
  };
  return stage;
}
