"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ZhuyinPreferences {
  /** 單元自己沒改過時用的，在設定頁改 */
  byDefault: boolean;
  units: Record<string, boolean>;
  setEnabled: (path: string, enabled: boolean) => void;
}

/** 注音是閱讀偏好：單元自己改過的記在 units，沒改過的用預設 */
export const useZhuyinPreferences = create<ZhuyinPreferences>()(
  persist(
    (set) => ({
      byDefault: false,
      units: {},
      setEnabled: (path, enabled) =>
        set((state) => ({ units: { ...state.units, [path]: enabled } })),
    }),
    { name: "teachbox-zhuyin" },
  ),
);

/** 這個單元現在要不要注音 */
export const useZhuyin = (path: string) => useZhuyinPreferences((s) => s.units[path] ?? s.byDefault);

export async function loadZhuyinFont() {
  await Promise.all([
    ["400", "Regular"],
    ["700", "Bold"],
    ["900", "Heavy"],
  ].map(async ([weight, style]) => {
    try {
      const fonts = await document.fonts.load(`${weight} 24px "Bpmf Zihi Sans"`, "學習國語");
      if (fonts.length) return;
    } catch {
      // CSS FontFace 下載失敗後會保留 error 狀態；建立新實例才能重試。
    }
    const font = new FontFace("Bpmf Zihi Sans", `url("/fonts/bpmf-zihi-sans/BpmfZihiSans-${style}.woff2")`, { weight });
    document.fonts.add(await font.load());
  }));
}
