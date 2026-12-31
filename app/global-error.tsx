"use client";

import "@/styles/globals.css";
import { NOTICE_PRIMARY, NoticePage } from "@/components/templates/NoticePage";
import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

/** 整頁壞掉時的畫面，多半是改版時抓不到新檔案，重新載入就好 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="zh-TW">
      <body className="bg-paper text-ink font-sans">
        <NoticePage
          image="/images/covers/cutout/broken-page.webp"
          title="頁面沒有載入完整"
          actions={
            <button type="button" className={NOTICE_PRIMARY} onClick={() => location.reload()}>
              重新載入
            </button>
          }
        >
          重新載入通常就會好。你的名單和題庫都還在。
        </NoticePage>
      </body>
    </html>
  );
}
