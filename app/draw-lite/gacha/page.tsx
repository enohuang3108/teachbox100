"use client";

import { lite } from "@/components/draw-lite/version";
import { GachaPage } from "@/components/draw/GachaPage";

// 實驗：抽籤六頁改用自己的引擎（components/draw-lite/），跟 /draw/gacha 並排比較。不進目錄、不給搜尋引擎收
export default function Page() {
  return <GachaPage {...lite("gacha")} />;
}
