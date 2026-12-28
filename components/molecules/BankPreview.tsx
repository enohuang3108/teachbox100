"use client";

import { BankCodeError, lookUpBank } from "@/lib/library/follow";
import type { SharedBank } from "@/lib/library/bank-code";
import { useEffect, useState } from "react";

type Preview = { state: "idle" } | { state: "loading" } | { state: "ok"; bank: SharedBank } | { state: "failed"; reason: string };

/** 打完代碼先查是哪一份。等 0.4 秒：貼上或打 8 碼的分享連結會先經過 6 碼，不用替那一瞬間查 */
export function useBankPreview(code: string | null): Preview {
  // 查詢結果記著是哪個代碼的：代碼一改，舊結果自然變回「查詢中」
  const [result, setResult] = useState<{ code: string; preview: Preview }>();
  useEffect(() => {
    if (!code) return;
    let alive = true;
    const settle = (preview: Preview) => alive && setResult({ code, preview });
    const timer = setTimeout(() => {
      lookUpBank(code)
        .then((bank) => settle({ state: "ok", bank }))
        .catch((error) => settle({ state: "failed", reason: error instanceof BankCodeError ? error.message : "暫時查不到，請稍後再試" }));
    }, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [code]);
  if (!code) return { state: "idle" };
  return result?.code === code ? result.preview : { state: "loading" };
}

export function BankPreview({ preview }: { preview: Preview }) {
  return (
    <div aria-live="polite" className="text-sm empty:hidden">
      {preview.state === "loading" && <p className="text-muted-foreground">查詢中…</p>}
      {preview.state === "failed" && <p className="text-danger-ink">{preview.reason}</p>}
      {preview.state === "ok" && (
        <div className="bg-muted rounded-2xl px-4 py-3">
          <p className="text-h3 text-ink line-clamp-2">{preview.bank.title}</p>
          <p className="text-caption text-ink-soft mt-1">
            {preview.bank.questions.length} 題，{preview.bank.author}
          </p>
        </div>
      )}
    </div>
  );
}
