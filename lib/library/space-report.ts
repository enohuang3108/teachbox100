import { report } from "@/lib/report";

const KEYS = { banks: "question-banks", lessons: "my-lessons", rosters: "class-rosters" };
let reported = false;

/** 瀏覽器的空間滿了、存不進去：記下是誰占的，用來決定要不要把照片搬到 IndexedDB。只送字數，不送內容；一次開頁一筆 */
export function reportFull(saving: "bank" | "lesson") {
  if (reported) return;
  reported = true;
  try {
    const sizes = Object.fromEntries(Object.entries(KEYS).map(([name, key]) => [name, localStorage.getItem(key)?.length ?? 0]));
    const total = Object.keys(localStorage).reduce((n, key) => n + key.length + (localStorage.getItem(key)?.length ?? 0), 0);
    report("瀏覽器空間滿了", { level: "warning", tags: { feature: "storage-full", saving }, extra: { ...sizes, total } });
  } catch { /* 連讀都讀不到就算了 */ }
}
