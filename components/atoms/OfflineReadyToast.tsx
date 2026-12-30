"use client";

import { storeOffline } from "@/lib/offline-assets";
import { pageSettled } from "@/lib/page-settled";
import { report } from "@/lib/report";
import { useEffect } from "react";
import { toast } from "sonner";

// 存過的版本，避免每次開 App 都重抓 40MB。讀寫都可能被瀏覽器擋掉（無痕、關站台資料），
// 所以一律包起來——抓不到就當沒存過，最多多抓一次
const DONE_KEY = "offline-assets-version";
const readDone = () => {
  try {
    return localStorage.getItem(DONE_KEY);
  } catch {
    return null;
  }
};
const writeDone = (v: string) => {
  try {
    localStorage.setItem(DONE_KEY, v);
  } catch {
    /* 存不了就算了，下次再抓一遍 */
  }
};

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  // iOS 主畫面 App 沒有 display-mode，只有這個非標準屬性
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

let reported = false;
/** 全部存好才寫版本號。回傳 done 是這次剛存好，lost 是還有沒存到的，same 是早就存好了 */
async function store() {
  const res = await fetch("/offline-assets.json");
  const { version, urls }: { version: string; urls: string[] } = await res.json();
  if (readDone() === version) return "same";
  const { SLICES } = await import("@/lib/generated/full-font");
  const all = [...urls, ...SLICES.map(([url]) => url)];
  const { lost, why } = await storeOffline(all);
  if (lost) {
    // 老師自己斷網不算；一次開頁送一筆
    if (navigator.onLine && !reported) {
      reported = true;
      const space = await navigator.storage?.estimate?.().catch(() => null);
      report("離線教材沒存完", { level: "warning", tags: { feature: "offline-assets" }, extra: { lost, total: all.length, why, usedMB: Math.round((space?.usage ?? 0) / 1e6), quotaMB: Math.round((space?.quota ?? 0) / 1e6) } });
    }
    return "lost";
  }
  writeDone(version);
  return "done";
}

/**
 * 裝成 App 之後，第一次打開時把全部教材素材抓進裝置，抓完跳 toast（Toaster 在 root layout）。
 * 沒抓完也要說：老師以為存好了，到沒網路的教室才發現就來不及。連上網路或下次打開會接著抓。
 *
 * 素材刻意不放在 service worker 的 precache 裡：那會讓只是來看一眼的訪客
 * 也在背景付掉 20MB。清單由 next.config.js 在建置時產生。
 * 完整中文字型（約 17 MB）同樣只在這裡抓，切片的網址帶打包時的 hash，從 full-font.ts 拿。
 */
export const OfflineReadyToast = () => {
  useEffect(() => {
    if (!isStandalone() || !("caches" in window)) return;
    // 沒要過的話，裝置空間不夠時瀏覽器會自己把存好的教材清掉
    void navigator.storage?.persist?.().catch(() => false);

    let alive = true;
    let running = false;
    const run = async () => {
      if (running || !alive) return;
      running = true;
      const result = await store().catch(() => (navigator.onLine ? "lost" : "same"));
      running = false;
      if (!alive) return;
      if (result === "done") toast.success("教材存好了，沒網路也能用", { id: "offline-ready" });
      else if (result === "lost") toast.warning("教材還沒存完，連上網路會接著存", { id: "offline-ready" });
    };
    // 這一頁自己要用的先抓
    void pageSettled.then(run);
    window.addEventListener("online", run);
    return () => {
      alive = false;
      window.removeEventListener("online", run);
    };
  }, []);

  return null;
};
