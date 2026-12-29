"use client";

import { NOTICE_PRIMARY, NOTICE_SECONDARY, NoticePage } from "@/components/templates/NoticePage";
import { useEffect, useState } from "react";

/** 平常是 service worker 拿這一頁頂替打不開的頁，網址還是原本那個，重新載入就會打開它；直接開 /offline 的回首頁 */
const open = () => (location.pathname === "/offline" ? location.assign("/") : location.reload());

export default function OfflinePage() {
  const [trying, setTrying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    window.addEventListener("online", open);
    return () => window.removeEventListener("online", open);
  }, []);

  const retry = async () => {
    setTrying(true);
    setFailed(false);
    try {
      // 先問一聲：還是不通就留在這裡，不要整頁閃一下又回來
      await fetch("/", { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(8000) });
      open();
    } catch {
      setFailed(true);
      setTrying(false);
    }
  };

  return (
    <NoticePage
      image="/images/covers/cutout/offline.webp"
      title="目前沒有網路"
      actions={
        <>
          <button type="button" onClick={retry} disabled={trying} className={`${NOTICE_PRIMARY} disabled:opacity-60`}>
            {trying ? "連線中…" : "再試一次"}
          </button>
          {/* 不用 Link：換頁的資料離線時拿不到，整頁載入才有存好的首頁 */}
          <a href="/" className={NOTICE_SECONDARY}>
            回首頁
          </a>
        </>
      }
    >
      <span aria-live="polite">{failed ? "還是連不上，檢查一下 Wi-Fi 或行動網路。" : "檢查一下 Wi-Fi 或行動網路，連上後會自動打開。"}</span>
    </NoticePage>
  );
}
