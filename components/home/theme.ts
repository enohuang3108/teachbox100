import { useSyncExternalStore } from "react";
import { THEME_STORAGE, savedTheme, type ThemeKey } from "./theme-key";

/** 首頁場景配色目前的選擇。導覽列每一頁都載，所以這裡不碰 three；真正的色票在 islands/themes.js，清單在 theme-key.ts */
export { THEME_LIST, seasonOf, type ThemeKey } from "./theme-key";

const listeners = new Set<() => void>();
let current: ThemeKey | undefined;

export const getTheme = (): ThemeKey => (current ??= savedTheme());

export function setTheme(key: ThemeKey) {
  current = key;
  try {
    localStorage.setItem(THEME_STORAGE, key);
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
