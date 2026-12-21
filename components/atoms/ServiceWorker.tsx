"use client";

import { hasScene, pageSettled, SCENE_SETTLE_MAX_MS, settle } from "@/lib/page-settled";
import { usePathname, useRouter } from "next/navigation";
import { warmOnIntent } from "@/components/cannon-lite/warm";
import { warmHomeOnIntent } from "@/components/home-lite/warm";
import { warmMorrisOnIntent } from "@/components/morris-lite/warm";
import { useEffect } from "react";

/**
 * 註冊 service worker。它一裝好就會在背景抓離線要用的東西：全部頁面與完整中文字型，約 17 MB。
 * next.config.js 關掉了自動註冊，改成等頁面到齊才註冊。dev 沒有 service worker，window.serwist 不存在。
 */
export function ServiceWorker() {
  const pathname = usePathname();
  const router = useRouter();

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

  // 首頁由 HomeScene 決定什麼時候算到齊；還沒好就離開首頁，也算到齊。
  // 有 3D 的單元頁等第一格畫出來（revealStage），最多等 SCENE_SETTLE_MAX_MS
  useEffect(() => {
    if (pathname === "/") return;
    if (!hasScene(pathname)) return settle();
    const timer = window.setTimeout(settle, SCENE_SETTLE_MAX_MS);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  // 回首頁的 logo 不在進頁時預抓：首頁的預抓會帶著首頁的模型與字型，跟這一頁的 3D 搶頻寬。到齊之後再抓
  useEffect(() => {
    let alive = true;
    pageSettled.then(() => {
      if (!alive || location.pathname === "/") return;
      const idle = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 200));
      idle(() => alive && router.prefetch("/"));
    });
    return () => {
      alive = false;
    };
  }, [router]);

  // 實驗中的自己引擎（/quiz/cannon-lite）：滑到連結就先開 worker 下載場景
  useEffect(() => warmOnIntent(), []);
  useEffect(() => warmHomeOnIntent(), []);
  useEffect(() => warmMorrisOnIntent(), []);

  return null;
}
