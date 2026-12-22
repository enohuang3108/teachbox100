"use client";

import { RailRushPage } from "@/components/rail-rush/RailRushPage";
import RailLite, { RailLiteCanvas } from "@/components/rail-rush-lite/RailLite";
import { firstMap } from "@/components/rail-rush-lite/unit";

// 實驗：鋪軌大作戰改用自己的引擎（components/rail-rush-lite/），跟 /rail-rush 並排比較。不進目錄、不給搜尋引擎收
export default function Page() {
  return <RailRushPage lite={{ canvas: (started) => <RailLiteCanvas started={started} />, Scene: RailLite, firstMap }} />;
}
