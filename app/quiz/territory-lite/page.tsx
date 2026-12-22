"use client";

import { TerritoryPage } from "@/components/territory/TerritoryPage";
import TerritoryLite, { TerritoryLiteCanvas } from "@/components/territory-lite/TerritoryLite";

// 實驗：領地戰改用自己的引擎（components/territory-lite/），跟 /quiz/territory 並排比較。不進目錄、不給搜尋引擎收
export default function Page() {
  return <TerritoryPage lite={{ canvas: (started) => <TerritoryLiteCanvas started={started} />, Scene: TerritoryLite }} />;
}
