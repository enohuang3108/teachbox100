import { PageDecor } from "@/components/atoms/PageDecor";
import { MyTabs } from "@/components/my/MyTabs";
import type { Metadata } from "next";
import type { ReactNode } from "react";

// 內容都是老師自己的，搜尋引擎看到的只會是空頁
export const metadata: Metadata = { robots: { index: false } };

export default function MyLayout({ children }: { children: ReactNode }) {
  return (
    <main className="relative min-h-screen">
      {/* 手機沒有留白放色塊，會壓到清單下面的字 */}
      <div className="max-md:hidden">
        <PageDecor />
      </div>
      <div className="mx-auto w-full max-w-3xl px-4 pt-6 pb-20 md:px-8 md:pt-24">
        <h1 className="text-h1 text-ink">我的教材</h1>
        <MyTabs />
        {children}
      </div>
    </main>
  );
}
