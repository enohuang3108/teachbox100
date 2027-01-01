import type { Metadata } from "next";
import type { ReactNode } from "react";

/** 試玩用的頁，不進目錄也不給搜尋引擎；選定呈現方式後整個資料夾拿掉 */
export const metadata: Metadata = { title: "接答案｜試玩", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
