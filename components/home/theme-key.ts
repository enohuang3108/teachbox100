// 首頁場景配色的清單，與沒有 React 也讀得到的「現在是哪一套」。自己引擎的啟動程式（打進 <head>）也用，所以只放這些。

/** dots 是按鈕上的小圓：草地色、主角色 */
export const THEME_LIST = [
  { key: "spring", name: "春天", dots: ["#acd771", "#f290a0"] },
  { key: "summer", name: "夏天", dots: ["#80cba7", "#a79fc8"] },
  { key: "autumn", name: "秋天", dots: ["#c9d07e", "#e46642"] },
  { key: "winter", name: "冬天", dots: ["#eaf2f4", "#7997a9"] },
  { key: "canyon", name: "峽谷", dots: ["#f2cd92", "#b75a3c"] },
  { key: "night", name: "午夜", dots: ["#5463a0", "#343b74"] },
] as const;
export type ThemeKey = (typeof THEME_LIST)[number]["key"];

/** 沒選過就跟著月份：3–5 春、6–8 夏、9–11 秋、12–2 冬。month 是 1–12 */
export const seasonOf = (month: number): ThemeKey =>
  (["winter", "spring", "summer", "autumn"] as const)[Math.floor((month % 12) / 3)];

export const THEME_STORAGE = "home-theme";

/** 選過的記在這台裝置上；沒選過、存的值不認得、讀寫被瀏覽器擋掉都跟著月份 */
export function savedTheme(): ThemeKey {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(THEME_STORAGE);
  } catch {
    /* 讀不到就跟著月份 */
  }
  return THEME_LIST.find((t) => t.key === saved)?.key ?? seasonOf(new Date().getMonth() + 1);
}
