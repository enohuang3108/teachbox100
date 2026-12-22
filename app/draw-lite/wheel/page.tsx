"use client";

import { lite } from "@/components/draw-lite/version";
import { WheelPage } from "@/components/draw/WheelPage";

// 實驗：抽籤六頁改用自己的引擎（components/draw-lite/），跟 /draw/wheel 並排比較。不進目錄、不給搜尋引擎收
export default function Page() {
  return <WheelPage {...lite("wheel")} />;
}
