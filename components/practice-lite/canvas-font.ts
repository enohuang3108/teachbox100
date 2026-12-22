// worker 裡的 lib/canvas-font.ts：3D 裡的字只有幾十個、一種粗細，切成一個小檔，worker 一開就自己抓，不等頁面的字型
import { TEXT_FAMILY } from "@/lib/gl/canvas-text";
import { SCENE_FONT } from "./generated/font";

/**
 * 教學單元的 3D 裡寫得到的字。漏了的話 export-practice.mjs 會停下來說缺哪個；
 * 加了字要重跑 uv run scripts/practice-font.py，再重包八個單元的 worker。
 */
export const SCENE_TEXT = "0123456789點錢包裡的放到這元總金額售價客人付收銀機該找每排隻有上午下要";
export const CANVAS_FAMILY = TEXT_FAMILY;
export { SCENE_FONT };

let waiting: (() => void)[] | null = [];
/** 字型好了（或確定載不到）：排隊的字這時候才畫 */
export function fontsReady() { const all = waiting ?? []; waiting = null; for (const draw of all) draw(); }
/**
 * 字型到之前不畫：第一次在 worker 裡畫字要花 30 毫秒，會擋住第一格；
 * 而且用系統字畫過一次，Chrome 會把「這串設定＝系統字」記住，字型到了重畫還是系統字。
 */
export function paintText(_text: string, draw: () => void) { if (waiting) waiting.push(draw); else draw(); }
