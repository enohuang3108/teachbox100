import type { Page } from "@playwright/test";

/** 只拿掉主執行緒的 WebGL；worker 照樣畫得出來，測試請用下面的 withoutScene */
const withoutWebGL = (page: Page) =>
  page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith("webgl") ? null : Reflect.apply(original, this, [type, ...rest]);
    } as typeof original;
  });

/** 畫不出 3D 的瀏覽器：three.js 版拿不到 WebGL，自己的引擎拿不到 OffscreenCanvas（只拿掉 WebGL 的話 worker 照樣畫得出來） */
export async function withoutScene(page: Page) {
  await withoutWebGL(page);
  await page.addInitScript(() => { Reflect.deleteProperty(HTMLCanvasElement.prototype, "transferControlToOffscreen"); });
}

/** 沒有顯示卡時首頁的 3D 會被當成慢機器收掉：要看 3D 的首頁測試先說一聲留著 */
export const keepScene = (page: Page) => page.addInitScript(() => { Object.assign(window, { __keepScene: true }); });
