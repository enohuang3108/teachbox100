"use client";

import { useEffect, useState } from "react";

/** 給人掃的 QR。先佔滿位子，生好再淡入，對話框不會先小後大跳一下；text 還沒有就只佔位 */
export function QrCode({ text, alt }: { text: string | null; alt: string }) {
  const [qr, setQr] = useState<{ text: string; src: string } | null>(null);
  useEffect(() => {
    if (!text) return;
    let alive = true;
    // qrcode 只有這時才用得到，動態載入不佔首屏
    import("qrcode")
      .then(({ toDataURL }) => toDataURL(text, { margin: 1, width: 640, color: { dark: "#2b2622", light: "#ffffff" } }))
      .then((src) => alive && setQr({ text, src }))
      .catch(() => {}); // 載不到時連結還在旁邊，照樣能用
    return () => {
      alive = false;
    };
  }, [text]);
  return (
    <div className="bg-ink/[0.04] aspect-square w-full overflow-hidden rounded-2xl">
      {qr && qr.text === text && <img src={qr.src} data-join-url={text} alt={alt} className="animate-in fade-in size-full duration-200 ease-out" />}
    </div>
  );
}
