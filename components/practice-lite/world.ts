// 教學單元自己的引擎：場景程式（components/practice/scene.js＋各單元的 place.js）跟 three.js 版是同一份，在 worker 裡原封不動重跑，
// 打包時把 three 換成 lib/gl/three-lite（scripts/launcher/practice/alias.mjs）。這裡把跑出來的場景樹畫出來：
// 形狀照指紋到場景檔裡找（scripts/launcher/export-practice.mjs 先算好的），收到一份畫一份。
import type { ThemeKey } from "@/components/home/theme-key";
import { SIDE_RIGHT, SUN, createScene } from "@/components/practice/scene";
import { loadTextFonts } from "@/lib/gl/canvas-text";
import type { V3 } from "@/lib/gl/math";
import type { Insets } from "@/lib/gl/orbit";
import type { BasicMat, Draw, Geo, Mat, Renderer } from "@/lib/gl/renderer";
import type { createShapePacks } from "@/lib/gl/shape-packs";
import { sphereOf, streamScene, type FileDraw, type SceneFile } from "@/lib/gl/scene-file";
import { InstancedMesh, Mesh, MeshBasicMaterial, loading, type Object3D, type Scene, type Texture } from "@/lib/gl/three-lite";
import { printOf } from "@/lib/gl/three-lite/hash";
import { createViewport } from "@/lib/gl/viewport";
import { runWorker, type BaseInit } from "@/lib/gl/worker-shell";
import { THEMES } from "@/components/home/islands/themes";
import { SCENE_FONT, fontsReady } from "./canvas-font";
import { Picture } from "./picture";
import { stock, type ProductPart } from "./products";

type World = ReturnType<typeof createScene>;
type Item = FileDraw & { h: number };
type State = Record<string, unknown>;
interface PracticeFile extends SceneFile { products?: Record<string, ProductPart[]> }
export interface PracticeInit extends BaseInit { theme: ThemeKey; origin: string; size: number }

/** @param opening 頁面還沒接上之前先擺的樣子；跟頁面一打開的狀態一樣，接手時畫面才不會變。tall：讓給主角的那一塊是直的 */
export function runPractice(place: (ctx: never) => unknown, opening: (tall: boolean) => unknown, /* @animals */packs?: ReturnType<typeof createShapePacks>/* @end */) {
  const geos = new Map<number, Geo>(), wanted = new Set<number>();
  const viewport = createViewport();
  let world: World | null = null, theme: ThemeKey = "winter", still = false, insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  let state: State = {}, laid: State | null = null, given = false, shot = "setup", stocked = false, streamed = false, lettered = false, late = false, seen = -1;
  let openPhotos = () => {};

  // ---------- 場景樹 → 繪製項目 ----------
  /** 每個網格一份繪製項目，矩陣變了才抄；不在場上的（收走的錢）留給下一個同樣形狀的用 */
  let drawn = new Map<Mesh, Draw>();
  const spare = new Map<Geo, Draw[]>(), basics = new WeakMap<MeshBasicMaterial, BasicMat>(), versions = new WeakMap<InstancedMesh, number>(), uploaded = new WeakMap<Texture, number>();
  let draws: Draw[] = [], walking = false;
  const textures = new Set<Texture>();
  /** 材質；貼圖還沒有內容的字先不畫 */
  function matOf(m: Mesh["material"]): Mat | null {
    if (m instanceof Picture) {
      const map = m.uniforms.uMap.value, u = m.mat.uniforms;
      textures.add(map); u.uShow = uploaded.has(map) ? 1 : 0; u.uMap = map.slot;
      return m.mat;
    }
    if (!(m instanceof MeshBasicMaterial)) return m as unknown as Mat;
    let b = basics.get(m);
    if (!b) basics.set(m, (b = { k: "basic", color: [m.color.r, m.color.g, m.color.b], opacity: m.opacity, transparent: m.transparent, double: m.side === 2 }));
    if (m.map) { textures.add(m.map); if (!uploaded.has(m.map)) return null; b.map = m.map.slot; }
    return b;
  }
  function collect(r: Renderer, scene: Scene) {
    const next = new Map<Mesh, Draw>(), list: Draw[] = [];
    let moved = false; walking = false; textures.clear();
    const visit = (o: Object3D) => {
      if (!o.visible) return;
      if (o instanceof Mesh) {
        /* @animals */
        if (packs) {
          const batch = o as Mesh & { prepare?: (ready: (kind: string) => boolean) => boolean };
          if (batch.prepare && !batch.prepare(packs.ready)) return;
        }
        /* @end */
        const print = printOf(o.geometry), geo = geos.get(print), mat = geo && matOf(o.material);
        if (print && !geo) wanted.add(print);
        if (geo && mat) {
          const many = o instanceof InstancedMesh ? o : null;
          let d = drawn.get(o);
          if (!d || d.geo !== geo) {
            d = (!many && spare.get(geo)?.pop()) || { geo, mat, model: new Float32Array(16), cast: false, receive: false, ...(many ? { instances: { count: 0, matrices: many.instanceMatrix.array, colors: many.instanceColor?.array ?? null }, lazyShadow: true } : { bounds: sphereOf(geo) }) };
            if (o.castShadow) moved = true;
          }
          d.mat = mat; d.cast = o.castShadow; d.receive = o.receiveShadow; d.order = o.renderOrder;
          const from = o.matrixWorld.elements, to = d.model;
          for (let i = 0; i < 16; i++) if (to[i] !== Math.fround(from[i])) { to.set(from); if (d.cast) moved = true; break; }
          if (many) {
            const v = many.instanceMatrix.version + (many.instanceColor?.version ?? 0);
            if (versions.get(many) !== v || d.instances!.count !== many.count) { versions.set(many, v); d.instances!.count = many.count; d.dirty = true; if (d.cast) walking = true; }
          }
          next.set(o, d); list.push(d);
        }
      }
      for (const c of o.children) visit(c);
    };
    visit(scene);
    for (const [o, d] of drawn) if (next.get(o) !== d) {
      if (d.cast) moved = true;
      /* @animals */
      // 分檔留在記憶體，整批退場就交還顯示卡的空間。
      if (packs?.owns(d.geo) && !list.some((item) => item.geo === d.geo)) r.freeGeo(d.geo);
      /* @end */
      if (!d.instances) { const pool = spare.get(d.geo); if (pool) pool.push(d); else spare.set(d.geo, [d]); }
    }
    drawn = next; draws = list;
    if (moved) r.invalidateShadow();
  }
  /** 一格最多上傳兩張，不會卡一大格。字要等字型到了再貼，才不會先閃一下別的字型 */
  function upload(r: Renderer) {
    let n = 0, more = false;
    for (const t of textures) {
      if (!t.version || uploaded.get(t) === t.version || !t.image) continue;
      if (t.image instanceof OffscreenCanvas && !lettered) continue;
      if (n === 2) { more = true; break; }
      n++; r.setTexture(t.slot, t.image, t.anisotropy); uploaded.set(t, t.version);
      if (t.image instanceof ImageBitmap) { t.image.close(); t.image = null; }
    }
    if (n || more) world!.wake();
    return !n;
  }

  // ---------- 場景 ----------
  const isTall = () => { const s = viewport.current; return !!s && s.height - insets.top - insets.bottom > s.width - insets.left - insets.right; };
  const fit = () => { const s = viewport.current; if (s) world?.resize(s.width, s.height, insets); };
  function build() {
    world?.dispose();
    drawn = new Map(); draws = [];
    world = createScene({ place: place as never, theme, still });
    world.show(shot);
    if (stocked) put();
  }
  /** 商品到了（檔頭）才擺得出主角 */
  function put() {
    if (!viewport.current) return;
    if (!given) laid = opening(isTall()) as State;
    world!.set(given ? state : laid);
    fit();
  }

  // ---------- 每一格 ----------
  let last = 0, sent = "", beat = 0, resting = true;
  function frame(now: number, r: Renderer) {
    const size = viewport.current;
    if (!world || !size || size.width < 2) return false;
    viewport.watch(now);
    const dt = Math.min(0.033, Math.max(0, (now - last) / 1000)); last = now;
    if (viewport.version !== seen) { seen = viewport.version; world.wake(); }
    // 人和羊一直在動：影子隔兩格才重畫，停下來的那一格補一次
    if (!world.step(now, dt)) { if (resting) return false; resting = true; r.invalidateShadow(); r.render(draws); return; }
    world.scene.updateMatrixWorld();
    collect(r, world.scene as unknown as Scene);
    const settled = upload(r);
    if (walking) { resting = false; if (++beat % 3 === 0) r.invalidateShadow(); }
    r.setCamera(Float32Array.from(world.cam.matrixWorld.elements), Float32Array.from(world.cam.projectionMatrix.elements));
    r.setLook({ sideRight: SIDE_RIGHT as unknown as V3, shadowColor: THEMES[theme].shade as V3 });
    r.render(draws);
    if (!draws.length) return false;
    const spots = world.spots(), key = JSON.stringify(spots);
    if (key !== sent) { sent = key; shell.ctx.postMessage({ type: "spots", spots }); }
    if (streamed && lettered && settled) {
      shell.complete({ drawCalls: r.drawCalls.last });
      // 場景要的形狀場景檔裡沒有：改了場景卻沒重新匯出（e2e 會看這個）
      const missing = [...wanted].filter((h) => !geos.has(h)).length;
      if (missing && !late) { late = true; shell.ctx.postMessage({ type: "missing", count: missing }); }
    }
  }

  let gl: WebGL2RenderingContext | null = null;
  const shell = runWorker<PracticeInit>({
    bakeShadow: (place as { bakeShadow?: boolean }).bakeShadow,
    async init(m) {
      viewport.start(m);
      still = m.reducedMotion; theme = m.theme; loading.origin = m.origin;
      // 滑到連結就預熱的：照片等頁面接手再抓
      if (m.warm) loading.ready = new Promise<void>((done) => { openPhotos = done; });
      const file = shell.body(m), t0 = performance.now();
      void loadTextFonts([{ url: m.origin + SCENE_FONT }]).finally(() => { lettered = true; fontsReady(); world?.wake(); });
      build();
      shell.mark("built"); shell.spin(t0);
      let at = 0;
      await streamScene<PracticeFile>(await file, m.size, {
        onHeader: (f) => { shell.mark("header"); header = f; stock(f.products ?? {}); stocked = true; put(); },
        onItem: (item) => { if (item.kind === "draw") geos.set((header!.items[at] as Item).h, item.draw.geo); at++; world!.wake(); },
      });
      streamed = true; world!.wake();
      /* @animals */
      if (packs) {
        // 尚未出場的節點不會進 collect，也要核對每包的指紋，免得漏匯出卻一直等。
        const files = packs.files;
        let missing = 0;
        (world!.scene as unknown as Scene).traverse((o) => {
          if (!(o instanceof Mesh)) return;
          for (const key of (o as Mesh & { packs?: string[] }).packs ?? []) {
            if (!files[key]?.prints.includes(printOf(o.geometry))) missing++;
          }
        });
        if (missing) shell.ctx.postMessage({ type: "missing", count: missing });
        await loading.ready;
        packs.start(m.origin, geos, () => world?.wake());
      }
      /* @end */
    },
    size(c, m) {
      const v = m as unknown as { width: number; height: number; dpr: number; insets: Insets };
      insets = v.insets;
      viewport.size(v); viewport.attach(c, null);
      if (stocked && world) put();
    },
    canvas(r, c) {
      gl = r.gl;
      r.setShadowSize(SUN.map); viewport.shadow(SUN.map); viewport.attach(c, r);
      const { at, left, right, top, bottom, near, far, bias, normalBias } = SUN;
      r.moveLight({ position: at as unknown as V3, target: [0, 0, 0], camera: { left, right, top, bottom, near, far }, bias, normalBias, radius: 1 });
      r.warm([{ kind: "basicUv", defines: ["MAP", "UV", "SLOT"] }]);
      world?.wake();
    },
    frame,
    message(data) {
      if (data.type === "resize") {
        const v = data as unknown as { width: number; height: number; dpr: number; insets: Insets }, tall = isTall();
        viewport.size(v); insets = v.insets;
        if (!given && stocked && tall !== isTall()) put(); else fit();
      } else if (data.type === "mount") {
        // 頁面的元件接上了：按鈕的位置再送一次；預熱之後又換了配色就重蓋
        sent = ""; openPhotos();
        if (data.theme !== theme) { theme = data.theme as ThemeKey; build(); }
        world?.wake();
      } else if (data.type === "state") {
        const next = data.state as State;
        for (const key of data.same as string[]) if (key in state) next[key] = state[key];
        // 跟開場擺的一樣就不動
        const first = !given && laid && JSON.stringify(next) === JSON.stringify(laid);
        state = first ? laid! : next; given = true;
        if (stocked && !first) world!.set(state);
      }
      else if (data.type === "show") { shot = data.shot as string; world?.show(shot); }
      else if (data.type === "cheer") world?.cheer();
      else if (data.type === "call") world?.call(data.method as string, data.args as unknown[]);
      // 測試用：假裝顯示卡被收走（畫布交給 worker 後，頁面碰不到它的 WebGL）
      else if (data.type === "lose") gl?.getExtension("WEBGL_lose_context")?.loseContext();
    },
  });
  let header: PracticeFile | null = null;
}
