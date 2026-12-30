"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** 付款還在確認時，每 5 秒重看一次；2 分鐘還沒有結果就不再等，請他之後再打開 */
export function PendingRefresh() {
  const router = useRouter();
  const [left, setLeft] = useState(24);
  const waiting = left > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => {
      setLeft((n) => n - 1);
      router.refresh();
    }, 5000);
    return () => clearInterval(timer);
  }, [router, waiting]);
  return (
    <p className="sponsor-lead" aria-live="polite">
      <span>{waiting ? "還在等付款結果，" : "銀行還沒有回覆，"}</span>
      <span>{waiting ? "確認後這一頁會自己更新。" : "請晚一點再打開這一頁。"}</span>
      <span>請先不要重新付款。</span>
    </p>
  );
}
