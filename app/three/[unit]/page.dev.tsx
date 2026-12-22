"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import type { ComponentType } from "react";

// 換成自己引擎的單元的 three.js 版，只在開發時有這一頁（next.config.js 的 pageExtensions，正式版不打包）：
// scripts/launcher/export-unit.mjs 從這裡匯出場景檔，compare.mjs 拿它跟正式頁比對畫面
const UNITS: Record<string, ComponentType> = {
  morris: dynamic(async () => {
    const [{ MorrisPage }, { default: Scene }] = await Promise.all([import("@/components/morris/MorrisPage"), import("@/components/morris/MorrisScene")]);
    return () => <MorrisPage Scene={Scene} />;
  }, { ssr: false }),
};

export default function Page() {
  const Unit = UNITS[useParams<{ unit: string }>().unit];
  return Unit ? <Unit /> : null;
}
