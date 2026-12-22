// worker 裡用 OffscreenCanvas 2D 畫字與圖、當貼圖貼到 3D 上：載字型、載圖。名字照 lib/canvas-font.ts 的 "TeachBox Unit"（單元的小字型）。
// worker 沒有頁面的 CSS，字型檔的網址由主執行緒從樣式表讀出來（unit-font-faces.ts）用訊息送進來；跟頁面同一個網址，走快取不會再下載。
export interface FontSource { url: string; range?: string }
/** 後面不接完整字型：worker 裡沒有。小字型沒有的字會落到系統字，用到的字要用測試確認都在 UNIT_CHARS 裡 */
export const TEXT_FAMILY = '"TeachBox Unit", sans-serif';

/** 把小字型載進 worker；載不到（或瀏覽器的 worker 沒有 FontFace）回 false，畫字就用系統字 */
export async function loadTextFonts(sources: FontSource[]): Promise<boolean> {
  const fonts = (self as unknown as { fonts?: FontFaceSet }).fonts;
  if (typeof FontFace === "undefined" || !fonts || !sources.length) return false;
  const done = await Promise.allSettled(sources.map(async ({ url, range }) => {
    const face = new FontFace("TeachBox Unit", `url(${JSON.stringify(url)})`, { weight: "200 900", ...(range ? { unicodeRange: range } : {}) });
    fonts.add(await face.load());
  }));
  return done.every((d) => d.status === "fulfilled");
}
/** 載一張圖；失敗回 null。url 要是完整網址（worker 是 blob 開的，相對路徑沒有根） */
export async function loadBitmap(url: string): Promise<ImageBitmap | null> {
  try {
    const res = await fetch(url);
    return res.ok ? await createImageBitmap(await res.blob()) : null;
  } catch { return null; }
}
/** 一塊畫布輪流畫很多張貼圖：畫完就用 renderer.setTexture 上傳，不用每張留一塊畫布 */
export function scratch(size: number) {
  const canvas = new OffscreenCanvas(size, size);
  return { canvas, ctx: canvas.getContext("2d")! };
}
