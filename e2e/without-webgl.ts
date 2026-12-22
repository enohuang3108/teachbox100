import type { Page } from "@playwright/test";

/** 讓這一頁拿不到 WebGL：首頁就停在靜態圖，畫面固定、可以截圖比對 */
export const withoutWebGL = (page: Page) =>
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
