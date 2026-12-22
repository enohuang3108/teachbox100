// worker 裡的畫布大小與畫質：每個單元共用，跟 lib/three-quality.ts 的 createQuality 同一套規則。
// 記憶體小的裝置一開始就限畫布像素；跑起來平均每格超過 SLOW_MS 再降一階、不升回來，降階時陰影貼圖縮到 SHADOW_LOW。
// 效能好的裝置不受影響。
import { LOWEST, SHADOW_LOW, SLOW_MS, startLevel } from "@/lib/three-quality";
import { canvasPixels } from "./first-frame";
import type { Renderer } from "./renderer";

export interface Size { width: number; height: number; dpr: number }

export function createViewport() {
  let cap = 1, level = 0, fullShadow = 0, canvas: OffscreenCanvas | null = null, renderer: Renderer | null = null;
  let current: Size | null = null;
  let version = 0;
  let warm = 0, spent = 0, counted = 0, lastFrame = 0;
  const apply = () => {
    if (!canvas || !current) return;
    version++;
    const [width, height] = canvasPixels(current, cap, level);
    if (renderer && fullShadow) renderer.setShadowSize(level >= 1 ? Math.min(fullShadow, SHADOW_LOW) : fullShadow);
    // 大小沒變就不要設：設了會清空畫布，第一格要重新等主執行緒掛上
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    renderer?.setSize(canvas.width, canvas.height);
  };
  return {
    /** init 訊息帶的 navigator.deviceMemory 與像素密度上限（單元的 unit.ts） */
    start(m: { deviceMemory?: number; cap: number }) { level = startLevel(m.deviceMemory); cap = m.cap; },
    attach(c: OffscreenCanvas, r: Renderer | null) { canvas = c; renderer = r; apply(); },
    /** 場景檔的陰影貼圖大小（降階時縮小用） */
    shadow(size: number) { fullShadow = size; apply(); },
    size(next: Size) { current = { width: next.width, height: next.height, dpr: next.dpr }; apply(); },
    get current() { return current; },
    /** 畫布大小或陰影貼圖換過幾次：畫布換大小會清空，靜止不重畫的單元（stage.ts 的 busy）看它補畫 */
    get version() { return version; },
    /** 每一格呼叫 */
    watch(now: number) {
      if (level >= LOWEST || !current) return;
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
      apply();
    },
  };
}
