"use client";

import { cn } from "@/lib/utils";
import { Link } from "next-view-transitions";
import { usePathname } from "next/navigation";

const TABS = [
  { path: "/my/banks", label: "題庫" },
  { path: "/my/rosters", label: "名單" },
];

export function MyTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="我的教材" className="border-border mt-4 mb-6 flex gap-6 border-b">
      {TABS.map(({ path, label }) => (
        <Link
          key={path}
          href={path}
          aria-current={pathname === path ? "page" : undefined}
          className={cn(
            "duration-hover focus-visible:ring-ring -mb-px border-b-2 py-3 text-base font-bold transition-colors outline-none focus-visible:ring-2",
            pathname === path ? "border-ink text-ink" : "text-muted-foreground hover:text-ink border-transparent",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
