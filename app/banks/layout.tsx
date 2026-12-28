import MyLayout from "@/app/my/layout";
import type { Metadata } from "next";

/**
 * 不讓搜尋引擎收錄：內容沒有先審過，清單又是進站後才抓，爬蟲只看得到空殼。
 * 等份數夠多、確認內容品質之後再開。
 */
export const metadata: Metadata = {
  title: "共享題庫",
  description: "老師們共享的題庫，用關鍵字、年級、科目找，加入後每個出題遊戲都能用。",
  alternates: { canonical: "/banks" },
  robots: { index: false },
};

export default MyLayout;
