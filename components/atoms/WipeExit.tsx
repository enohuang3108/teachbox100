"use client";

import { useTransitionRouter } from "next-view-transitions";
import { useEffect, useRef } from "react";

/**
 * 單元頁點回首頁（logo、麵包屑）：筆刷先刷到蓋滿再換頁，首頁拿著蓋滿的筆刷接手、好了再收（HomeScene）。
 * 開關是 <html data-wipe-back>，兩頁共用；筆刷沒顯示（手機設定頁 max-md:hidden）就照一般換頁
 */
export function WipeExit() {
  const mark = useRef<HTMLSpanElement>(null);
  const router = useTransitionRouter();
  const go = useRef(router);
  go.current = router;

  useEffect(() => {
    const wipe = mark.current?.closest<HTMLElement>(".wipe");
    if (!wipe || wipe.closest(".home")) return;
    // 首頁還蓋著就按上一頁回來：留著的開關會讓這頁的筆刷一直蓋著
    delete document.documentElement.dataset.wipeBack;
    const abort = new AbortController();
    const leave = async (e: MouseEvent) => {
      const link = (e.target as Element).closest?.('a[href="/"]');
      if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (getComputedStyle(wipe).display === "none") return;
      e.preventDefault();
      e.stopPropagation();
      const html = document.documentElement;
      if ("wipeBack" in html.dataset) return;
      html.style.setProperty("--wipe", getComputedStyle(wipe).getPropertyValue("--wipe"));
      html.dataset.wipeBack = "";
      const brush = wipe.getAnimations({ subtree: true });
      await Promise.all(brush.map((a) => a.finished));
      if (!abort.signal.aborted) go.current.push("/");
    };
    // 比 Link 的 onClick 早跑，擋下來自己換頁
    document.addEventListener("click", leave, { capture: true, signal: abort.signal });
    return () => abort.abort();
  }, []);

  return <span ref={mark} hidden />;
}
