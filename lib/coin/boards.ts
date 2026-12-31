/**
 * 三個場景裡放錢的那塊平面（場景單位），以及最多放幾枚。
 * 上限是「放滿了，投影在 1440×810 時最小那枚硬幣還有 60px」算出來的；改大小就跑 questions.test.ts。
 * area 是錢可以排的寬與深，corner 是圓角半徑，gap 是錢與錢的間隔，max 是最大縮放，
 * least 是硬幣至少要多寬，擠到比它小就先縮鈔票（都給 packMoney 用）。
 */
export interface Board {
  area: [number, number];
  max: number;
  gap: number;
  least: number;
  corner?: number;
}
type Boards = Record<"wide" | "tall", Board>;

/** 天平的盤子：20 枚 5 元換 100、20 枚 100 換 2000 都放得下 */
export const PAN_LIMIT = 20;
export const PAN: Boards = {
  wide: { area: [9.7, 7.7], max: 1, gap: 0.18, least: 1.4, corner: 2 },
  tall: { area: [6.8, 9.4], max: 1.1, gap: 0.18, least: 1.4, corner: 1.9 },
};

/** 找零的木盤 */
export const TRAY_LIMIT = 24;
export const TRAY: Boards = {
  wide: { area: [6.2, 3.95], max: 0.54, gap: 0.22, least: 0.88 },
  tall: { area: [9.65, 3.25], max: 0.54, gap: 0.22, least: 0.88 },
};

/** 野餐布：一題最多 20 枚（lib/coin/game.ts） */
export const CLOTH: Boards = {
  wide: { area: [19.8, 6.9], max: 1.2, gap: 0.35, least: 1.45 },
  tall: { area: [10.8, 10.2], max: 1.1, gap: 0.35, least: 1.45 },
};
