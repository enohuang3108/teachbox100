// 錢的大小：3D 模型（money3d.js）與自己的引擎（components/coin-intro-lite/）共用，不引入 three.js。

/**
 * 面額 → 高、寬、邊的顏色。單位跟 DOM 版的 Money 一樣是「字級」：硬幣之間照真的大小比例，
 * 鈔票照自己真的長寬比，但高度縮到跟 50 元差不多——照同一把尺，1 元看得清楚時百元鈔會有半個螢幕寬。
 */
export const MONEY: Record<number, { h: number; w: number; edge: string }> = {
  1: { h: 2.6, w: 2.6, edge: "#b57a5c" }, 5: { h: 2.85, w: 2.85, edge: "#9a9a96" }, 10: { h: 3.2, w: 3.2, edge: "#a9adb1" }, 50: { h: 3.45, w: 3.45, edge: "#b79a4c" },
  100: { h: 3.1, w: 6.4, edge: "#e3b7b4" }, 200: { h: 3.1, w: 6.64, edge: "#bcd0bd" }, 500: { h: 3.1, w: 6.94, edge: "#d9b9b0" }, 1000: { h: 3.1, w: 7.13, edge: "#b4c3d8" }, 2000: { h: 3.1, w: 7.38, edge: "#cdb5da" },
};
/** 硬幣與鈔票的厚度（字級） */
export const COIN_THICK = 0.275, NOTE_THICK = 0.06;
/** 硬幣的照片比硬幣小一圈，露出邊；照片浮在表面多高；鈔票兩端往上翹多高、沿長邊切幾段 */
export const FACE_INSET = 0.03, FACE_LIFT = 0.012, NOTE_CURL = 0.2, NOTE_PARTS = 12;
