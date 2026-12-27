"use client";

import { useZhuyinPreferences } from "@/lib/zhuyin";
import { usePathname } from "next/navigation";
import { useLayoutEffect } from "react";

/** 記錄當前單元偏好；只有標記的題目與作答選項套用字體。學生的平板給 forced，照老師那邊的設定。 */
export function ZhuyinFontController({ forced }: { forced?: boolean }) {
  const path = usePathname();
  const saved = useZhuyinPreferences((state) => state.units[path] ?? false);
  const enabled = forced ?? saved;

  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-zhuyin", enabled);
    return () => document.documentElement.removeAttribute("data-zhuyin");
  }, [enabled, path]);

  return null;
}
