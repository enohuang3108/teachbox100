import type { DirectionalLight, Object3D, Scene, WebGLRenderer } from "three";

/**
 * 單元 3D 場景的畫布解析度。學校電子白板的 GPU 與記憶體都小，畫布像素一多就掉格、吃光顯示記憶體。
 *
 * 效能好的裝置照舊：用裝置的 DPR（上限 cap），不會被降。只有兩種情況會降：
 * - 記憶體 4 GB 以下的裝置（Chrome 的 navigator.deviceMemory），一開始就把畫布限在約 1080p 的像素量
 * - 跑起來之後平均每格超過 SLOW_MS，往下降一階，降了不再升回來（升降來回會一直閃）
 * 降階時投影子的光源，陰影貼圖也縮到 SHADOW_LOW（2048² 的深度貼圖約 16 MB）。
 *
 * 自己的引擎（lib/gl/）只用這裡的階數與像素，什麼時候降看 lib/gl/pace.ts。
 * 首頁有自己的一套（components/home/islands/scene.js），這份給單元頁的引擎用。
 */

/** 降階後陰影貼圖的邊長上限 */
export const SHADOW_LOW = 1024;
/** 第 1 階的畫布像素上限：1080p */
export const PIXEL_BUDGET = 1920 * 1080;
/** 平均每格超過這麼久就降一階（約 22 fps）。量的是 rAF 間隔：30 Hz 螢幕或省電模式本來就是 33ms，門檻要高過它，效能好的裝置才不會被誤降 */
export const SLOW_MS = 45;
/** 剛開始、剛切回分頁的這段時間不算：shader 編譯、載入貼圖會卡幾格 */
const WARM_UP_MS = 1200;
/** 每累計這麼久的格子算一次平均 */
const SAMPLE_MS = 1500;
/** 最多降到這一階 */
export const LOWEST = 2;
/** 每一階相對像素上限的倍率；第 2 階再降三成 */
const STEP = [Infinity, 1, 0.7];
/** 再怎麼降都不低於這個 DPR，字和細線才看得出來 */
const FLOOR = 0.5;

/** 記憶體小的裝置從第 1 階起跳。拿不到 deviceMemory（Safari、Firefox）就當作不小，照原本的畫質 */
export const startLevel = (deviceMemory: number | undefined) => (deviceMemory !== undefined && deviceMemory <= 4 ? 1 : 0);

/** 這一階要用的 pixel ratio。第 0 階只套 cap，效能好的裝置跟沒加這套時一樣 */
export function pixelRatio({ dpr, cap, width, height, level }: { dpr: number; cap: number; width: number; height: number; level: number }) {
  const wanted = Math.min(dpr || 1, cap);
  if (level <= 0 || width < 1 || height < 1) return wanted;
  const budget = Math.sqrt(PIXEL_BUDGET / (width * height)) * STEP[Math.min(level, LOWEST)];
  return Math.max(Math.min(wanted, budget), Math.min(wanted, FLOOR));
}

/**
 * 每個引擎建一個：resize 時呼叫 size，每格呼叫 frame。frame 回傳 true 代表剛降了一階、畫布換了大小，要重畫。
 */
export function createQuality(
  renderer: WebGLRenderer,
  { cap, lights = [], scene }: { cap: number; lights?: DirectionalLight[]; scene?: Scene },
) {
  if (scene) bakeShadows(renderer, scene, lights);
  const nav = navigator as Navigator & { deviceMemory?: number };
  let level = startLevel(nav.deviceMemory);
  let width = 0, height = 0;
  const shadowSizes = lights.map((light) => light.shadow?.mapSize.x ?? 0);
  const shade = () =>
    lights.forEach((light, i) => {
      if (!light.shadow || !shadowSizes[i]) return;
      const size = level >= 1 ? Math.min(shadowSizes[i], SHADOW_LOW) : shadowSizes[i];
      if (light.shadow.mapSize.x === size) return;
      light.shadow.mapSize.set(size, size);
      // 換大小要丟掉舊的貼圖，下一次 render 會照新的大小重建
      light.shadow.map?.dispose();
      light.shadow.map = null;
    });
  let last = 0, warm = 0, spent = 0, frames = 0;
  const apply = () => {
    renderer.setPixelRatio(pixelRatio({ dpr: window.devicePixelRatio, cap, width, height, level }));
    renderer.setSize(width, height, false);
    shade();
  };
  // 分頁藏起來時 rAF 停住，回來第一格的間隔會很長，不能算
  const restart = () => { last = 0; warm = 0; spent = 0; frames = 0; };
  document.addEventListener("visibilitychange", restart);
  return {
    get level() { return level; },
    size(w: number, h: number) { width = w; height = h; apply(); },
    frame(now: number) {
      if (level >= LOWEST) return false;
      const ms = last ? now - last : 0;
      last = now;
      if (!ms) return false;
      if (warm < WARM_UP_MS) { warm += ms; return false; }
      spent += ms; frames++;
      if (spent < SAMPLE_MS) return false;
      const average = spent / frames;
      spent = 0; frames = 0;
      if (average <= SLOW_MS) return false;
      level++; warm = 0;
      if (width && height) apply();
      return true;
    },
    dispose() { document.removeEventListener("visibilitychange", restart); },
  };
}

/** 這一格會投影子的東西擺在哪、長什麼樣；有一點不同，陰影就要重畫 */
function casterPrint(scene: Scene, lights: DirectionalLight[]) {
  let print = 0, n = 0;
  const add = (o: Object3D) => {
    const e = o.matrixWorld.elements;
    for (let i = 0; i < 16; i++) print += e[i] * ((++n % 97) + 1);
  };
  scene.traverseVisible((o) => {
    if (!o.castShadow) return;
    add(o);
    const mesh = o as Object3D & {
      instanceMatrix?: { version: number };
      count?: number;
      skeleton?: { bones: Object3D[] };
      morphTargetInfluences?: number[];
    };
    if (mesh.instanceMatrix) print += mesh.instanceMatrix.version * 7919 + (mesh.count ?? 0) * 104729;
    // 換了幾何（城堡崩掉換成碎塊）或直接改頂點，位置沒變也要重畫
    const geometry = (o as Object3D & { geometry?: { id: number; attributes?: { position?: { version: number } } } }).geometry;
    if (geometry) print += geometry.id * 15485863 + (geometry.attributes?.position?.version ?? 0) * 3571;
    mesh.morphTargetInfluences?.forEach((w, i) => (print += w * (i + 3) * 131));
    mesh.skeleton?.bones.forEach(add);
  });
  lights.forEach((light) => { add(light); add(light.target); });
  return print + n;
}

/**
 * 陰影「烘一次」：陰影貼圖只跟光源和投影子的東西有關，跟鏡頭無關。設定頁鏡頭繞島時陰影根本沒變，
 * 原本卻每一格都把整個場景的深度再畫一遍。這裡改成只有投影子的東西動了、出現或消失才重畫，畫面跟每格重畫一樣。
 * 檢查放在 scene.onBeforeRender：three 在那之前已經更新好所有物件的位置，之後才畫陰影。
 */
export function bakeShadows(renderer: WebGLRenderer, scene: Scene, lights: DirectionalLight[] = []) {
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  let last = NaN;
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function (...args) {
    const print = casterPrint(scene, lights);
    // 降畫質換了陰影貼圖的大小，舊的被丟掉了，也要重畫
    if (print !== last || lights.some((light) => light.castShadow && !light.shadow.map)) renderer.shadowMap.needsUpdate = true;
    last = print;
    before.apply(this, args);
  };
}
