// worker 裡的畫布大小與畫質：每個單元共用，每一階多少像素照 lib/three-quality.ts。
// 記憶體小的裝置一開始就限畫布像素；跑起來不順再降，降了沒變順就升回來（pace.ts），降階時陰影貼圖縮到 SHADOW_LOW。
// 效能好的裝置不受影響。
import { SHADOW_LOW, startLevel } from "@/lib/three-quality";
import { canvasPixels } from "./first-frame";
import { createPace } from "./pace";
import type { Renderer } from "./renderer";

export interface Size { width: number; height: number; dpr: number }

export function createViewport() {
  let cap = 1, level = 0, fullShadow = 0, canvas: OffscreenCanvas | null = null, renderer: Renderer | null = null;
  let current: Size | null = null;
  let version = 0;
  let pace = createPace(0);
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
    start(m: { deviceMemory?: number; cap: number }) { level = startLevel(m.deviceMemory); pace = createPace(level); cap = m.cap; },
    attach(c: OffscreenCanvas, r: Renderer | null) { canvas = c; renderer = r; apply(); },
    /** 場景檔的陰影貼圖大小（降階時縮小用） */
    shadow(size: number) { fullShadow = size; apply(); },
    size(next: Size) { current = { width: next.width, height: next.height, dpr: next.dpr }; apply(); },
    get current() { return current; },
    /** 畫布大小或陰影貼圖換過幾次：畫布換大小會清空，靜止不重畫的單元（stage.ts 的 busy）看它補畫 */
    get version() { return version; },
    /** 每一格呼叫 */
    watch(now: number) {
      if (!current) return;
      const next = pace.step(now);
      if (next === null) return;
      level = next;
      apply();
    },
  };
}
