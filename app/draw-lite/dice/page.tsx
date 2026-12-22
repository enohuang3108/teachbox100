"use client";

import { lite } from "@/components/draw-lite/version";
import { DicePage } from "@/components/draw/DicePage";

// 實驗：抽籤六頁改用自己的引擎（components/draw-lite/），跟 /draw/dice 並排比較。不進目錄、不給搜尋引擎收
export default function Page() {
  return <DicePage {...lite("dice")} />;
}
