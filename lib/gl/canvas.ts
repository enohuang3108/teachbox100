/** 畫字、畫圖用的 2D 畫布：頁面上是 <canvas>，worker 裡是 OffscreenCanvas。教學單元的場景兩邊都會跑，一律用這個開 */
export function newCanvas(width: number, height: number) {
  if (typeof document === "undefined") return new OffscreenCanvas(width, height) as unknown as HTMLCanvasElement;
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  return canvas;
}
