"use client";

import { useState } from "react";

/**
 * 引擎程式與啟動程式直接放進 HTML（壓縮後約 30–45 KB），排在畫布後面：直接開網址時不用再等任何請求就能開 worker。
 * 頁面的 JS 本來就帶一份給站內換頁用，所以總下載量跟另外抓檔一樣。
 * - 引擎程式那段的 type 不是 JS，瀏覽器不會執行，啟動程式（shell.ts 的 bootEngine）拿它的文字開 worker。
 * - 啟動程式是一般的 inline script：解析到就立刻執行，一定排在第一次排版前面（shell.ts 的 holdPage 靠這個）。
 *   正式版的 CSS 寫在 HTML 裡，不會擋它；有外部 CSS 的話（dev）會等 CSS。
 * 站內換頁進來時不放。兩段程式都來自 generated/worker-src.ts（scripts/launcher/build-worker.mjs）
 */
export function InlineBoot({ unitKey, workerSrc, bootSrc }: { unitKey: string; workerSrc: string; bootSrc: string }) {
  const id = `${unitKey}-worker-src`;
  const [inHtml] = useState(() => typeof window === "undefined" || !!document.getElementById(id));
  if (!inHtml) return null;
  return (
    <>
      <script type="text/plain" id={id} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: workerSrc }} />
      <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: bootSrc }} />
    </>
  );
}
