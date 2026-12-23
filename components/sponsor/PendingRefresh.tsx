"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** 付款還在確認時，每 5 秒重看一次，最多看 2 分鐘 */
export function PendingRefresh() {
  const router = useRouter();
  useEffect(() => {
    let left = 24;
    const timer = setInterval(() => {
      if (--left <= 0) clearInterval(timer);
      router.refresh();
    }, 5000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
