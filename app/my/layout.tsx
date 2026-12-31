import { STAGE_COLORS } from "@/components/home/stage";
import { UnitFont } from "@/components/templates/UnitFont";
import type { Metadata } from "next";
import type { ReactNode } from "react";

// 內容都是老師自己的，搜尋引擎看到的只會是空頁
export const metadata: Metadata = { robots: { index: false } };

export default function MyLayout({ children }: { children: ReactNode }) {
  return (
    <main data-my className="text-ink min-h-svh" style={{ backgroundColor: STAGE_COLORS[0] }}>
      <UnitFont />
      <div className="mx-auto w-full max-w-[76rem] px-4 pt-6 pb-16 md:px-10 md:pt-28">{children}</div>
    </main>
  );
}
