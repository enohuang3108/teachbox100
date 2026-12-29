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

export const isTheme = (v: unknown): v is ThemeKey => THEME_LIST.some((t) => t.key === v);

/** 老師自己選過的，記在這台裝置上（登入後也跟著帳號）；沒選過、值不認得、瀏覽器不給讀是 null */
export function chosenTheme(): ThemeKey | null {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(THEME_STORAGE);
  } catch {
    /* 當作沒選過 */
  }
  return isTheme(saved) ? saved : null;
}

/** 沒選過就跟著月份 */
export const savedTheme = (): ThemeKey => chosenTheme() ?? seasonOf(new Date().getMonth() + 1);
