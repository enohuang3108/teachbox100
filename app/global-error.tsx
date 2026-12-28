"use client";

import "@/styles/globals.css";
import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import { Button } from "@/components/atoms/shadcn/button";

/** 整頁壞掉時的畫面，多半是改版時抓不到新檔案，重新載入就好 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="zh-TW">
      <body className="bg-paper text-ink grid min-h-dvh place-items-center p-6 font-sans">
        <main className="flex flex-col items-center gap-4 text-center">
          <h1 className="text-h1">頁面沒有載入完整</h1>
          <p className="text-body-lg text-ink-soft">重新載入通常就會好。你的名單和題庫都還在。</p>
          <Button size="lg" className="rounded-full" onClick={() => location.reload()}>
            重新載入
          </Button>
        </main>
      </body>
    </html>
  );
}
