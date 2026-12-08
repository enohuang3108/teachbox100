"use client";

import { pageSettled, settle } from "@/lib/page-settled";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * 註冊 service worker。它一裝好就會在背景抓離線要用的東西：全部頁面與完整中文字型，約 17 MB。
 * next.config.js 關掉了自動註冊，改成等頁面到齊才註冊。dev 沒有 service worker，window.serwist 不存在。
 */
export function ServiceWorker() {
  const pathname = usePathname();

  useEffect(() => {
    let alive = true;
    pageSettled.then(() => {
      if (!alive) return;
      const { serwist } = window as Window & {
        serwist?: { register: () => Promise<unknown> };
      };
      // 瀏覽器不給裝（無痕、關站台資料）就沒有離線功能，不影響使用
      serwist?.register().catch(() => {});
    });
    return () => {
      alive = false;
    };
  }, []);

  // 首頁由 HomeScene 決定什麼時候算到齊；還沒好就離開首頁，也算到齊
  useEffect(() => {
    if (pathname !== "/") settle();
  }, [pathname]);

  return null;
}
