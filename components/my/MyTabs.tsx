"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { path: "/my/lessons", label: "課程" },
  { path: "/my/banks", label: "題庫" },
  { path: "/my/rosters", label: "名單" },
  { path: "/my/shared", label: "共享題庫" },
];

/** 跟首頁「找教具」的標籤同一套長相。用 next/link 不走整頁淡入淡出：只有清單在換，標題與標籤不該閃 */
export function MyTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="我的教材" className="bg-sand inline-flex rounded-full p-[3px]">
      {TABS.map(({ path, label }) => (
        <Link
          key={path}
          href={path}
          aria-current={pathname === path ? "page" : undefined}
          className={cn(
            "duration-hover focus-visible:ring-ring flex h-11 items-center rounded-full px-4 text-base whitespace-nowrap min-[420px]:px-5 font-extrabold transition-[background-color,color,transform] outline-none focus-visible:ring-2 active:scale-[0.97]",
            pathname === path ? "bg-ink text-paper" : "hover:bg-ink/8",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
