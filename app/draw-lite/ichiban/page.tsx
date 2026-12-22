"use client";

import { lite } from "@/components/draw-lite/version";
import { IchibanPage } from "@/components/draw/IchibanPage";

// 實驗：抽籤六頁改用自己的引擎（components/draw-lite/），跟 /draw/ichiban 並排比較。不進目錄、不給搜尋引擎收
export default function Page() {
  return <IchibanPage {...lite("ichiban")} />;
}
