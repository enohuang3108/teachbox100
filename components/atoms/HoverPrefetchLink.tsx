"use client";

import { Link } from "next-view-transitions";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";

/**
 * 進頁時不預抓、滑過去或聚焦才抓的連結。App Router 的 prefetch={false} 連滑過去都不抓，第一次點會整頁冷抓；
 * 一頁裡有好幾個這種連結（「相關教具」、麵包屑），全部進頁就抓又會跟白板上的遊戲搶頻寬。
 */
export function HoverPrefetchLink({ href, onPointerEnter, onFocus, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const router = useRouter();
  const warm = () => router.prefetch(href);
  return (
    <Link
      {...props}
      href={href}
      prefetch={false}
      onPointerEnter={(event) => {
        warm();
        onPointerEnter?.(event);
      }}
      onFocus={(event) => {
        warm();
        onFocus?.(event);
      }}
    />
  );
}
