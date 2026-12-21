"use client";

import { CannonPage } from "@/components/cannon/CannonPage";

// 實驗：城堡戰改用自己的引擎（components/cannon-lite/），跟 /quiz/cannon 並排比較。不進目錄、不給搜尋引擎收
export default function Page() {
  return <CannonPage lite />;
}
