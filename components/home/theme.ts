import { useSyncExternalStore } from "react";

/**
 * 首頁場景配色的清單與目前的選擇。導覽列每一頁都載，所以這裡不碰 three；真正的色票在 islands/themes.js。
 * dots 是按鈕上的小圓：草地色、主角色
 */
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

const STORAGE_KEY = "home-theme";
const listeners = new Set<() => void>();
let current: ThemeKey | undefined;

/** 選過的記在這台裝置上；沒選過、存的值不認得、讀寫被瀏覽器擋掉都跟著月份 */
export function getTheme(): ThemeKey {
  if (current) return current;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {
    /* 讀不到就跟著月份 */
  }
  return (current = THEME_LIST.find((t) => t.key === saved)?.key ?? seasonOf(new Date().getMonth() + 1));
}

export function setTheme(key: ThemeKey) {
  current = key;
  try {
    localStorage.setItem(STORAGE_KEY, key);
  } catch {
    /* 存不了就只換這一次 */
  }
  listeners.forEach((f) => f());
}

export function onThemeChange(f: () => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}

/** 頁面是預先產生的，server 不知道現在幾月、也不知道選過什麼，回傳 null */
export const useTheme = () => useSyncExternalStore(onThemeChange, getTheme, () => null);
