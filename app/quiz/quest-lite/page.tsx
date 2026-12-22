"use client";

import { QuestGame } from "@/components/quest/QuestGame";
import { QuestLite, QuestLiteCanvas } from "@/components/quest-lite/QuestLite";

// 實驗：勇者大冒險改用自己的引擎（components/quest-lite/），跟 /quiz/quest 並排比較。不進目錄、不給搜尋引擎收
export default function Page() {
  return <QuestGame Scene={QuestLite} canvas={(started) => <QuestLiteCanvas started={started} />} />;
}
