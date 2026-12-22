import type { Page } from "@playwright/test";
import { withoutWebGL } from "./without-webgl";

/** 抽籤六頁的網址開頭：DRAW_PATH=/draw-lite 就測自己引擎的版本，同一份斷言兩版都要過 */
export const DRAW_PATH = process.env.DRAW_PATH ?? "/draw";

/** 畫不出 3D 的瀏覽器：three.js 版拿不到 WebGL，自己的引擎拿不到 OffscreenCanvas */
export async function withoutScene(page: Page) {
  await withoutWebGL(page);
  await page.addInitScript(() => Reflect.deleteProperty(HTMLCanvasElement.prototype, "transferControlToOffscreen"));
}
