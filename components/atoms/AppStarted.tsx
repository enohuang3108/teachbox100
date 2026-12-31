"use client";

import type { LoadWatch } from "@/lib/load-watch";
import { useEffect } from "react";

/** 告訴 HTML 裡的載入檢查（lib/load-watch.ts）：程式起來了 */
export function AppStarted() {
  useEffect(() => (window as unknown as { __load?: LoadWatch }).__load?.ok(), []);
  return null;
}
