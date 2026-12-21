"use client";

import { MorrisPage } from "@/components/morris/MorrisPage";
import { MorrisLiteCanvas } from "@/components/morris-lite/MorrisLite";

// 實驗：圈叉搶答改用自己的引擎（components/morris-lite/），跟 /quiz/morris 並排比較。不進目錄、不給搜尋引擎收
export default function Page() {
  return <MorrisPage liteCanvas={(started) => <MorrisLiteCanvas started={started} />} />;
}
