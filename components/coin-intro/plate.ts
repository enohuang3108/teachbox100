// 面額牌上的字：奶油色的牌子、深色的大字。three.js 版畫在頁面的 canvas，自己的引擎畫在 worker 的 OffscreenCanvas，同一段程式。
import { BRAND } from "@/lib/design-tokens";
import { CARD } from "./look";
import { PLATE } from "./layout";

/** 牌子上寫什麼；worker 裡只有單元小字型，lib/coin/intro-look.test.ts 檢查用到的字都在裡面 */
export const plateText = (value: number) => `${value} 元`;
const WIDE = 512;
/** 這塊牌子的畫布多大：w 是牌子在 3D 裡的寬 */
export const plateSize = (w: number): [number, number] => [WIDE, Math.round((WIDE * PLATE.h) / w)];

export function paintPlate(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, value: number, height: number, family: string) {
  const text = plateText(value);
  c.fillStyle = CARD; c.fillRect(0, 0, WIDE, height);
  c.fillStyle = BRAND.ink; c.textAlign = "center"; c.textBaseline = "alphabetic";
  let size = height * 0.92;
  do { size *= 0.97; c.font = `900 ${size}px ${family}`; } while (c.measureText(text).width > 476);
  c.fillText(text, WIDE / 2, height / 2 + size * 0.36);
}
