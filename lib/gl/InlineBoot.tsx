"use client";

import { useState } from "react";

/** 畫面已經出現過就不收，才不會閃一下。計時器的編號留給 shell.ts 的 holdPage 取消 */
const HOLD = `performance.getEntriesByType("paint").length||(document.documentElement.dataset.engineHold=setTimeout(function(){delete document.documentElement.dataset.engineHold},50))`;

/**
 * 引擎程式與啟動程式直接放進 HTML（壓縮後約 30–45 KB），排在畫布後面：直接開網址時不用再等任何請求就能開 worker。
 * 頁面的 JS 本來就帶一份給站內換頁用，所以總下載量跟另外抓檔一樣。
 * - 引擎程式那段的 type 不是 JS，瀏覽器不會執行，啟動程式（shell.ts 的 bootEngine）拿它的文字開 worker。
 * - 啟動程式是一般的 inline script：解析到就立刻執行，一定排在第一次排版前面（shell.ts 的 holdPage 靠這個）。
 *   正式版的 CSS 寫在 HTML 裡，不會擋它；有外部 CSS 的話（dev）會等 CSS。
 * - 最前面那一小段先收頁面，最多 50 毫秒，啟動程式讀到了再由 holdPage 接手。不收的話，大約一半的時候瀏覽器會趁引擎程式
 *   還在下載先排版、畫一次，啟動程式晚 0.08 秒才輪到，3D 跟著晚 0.1 秒（docs/seo/history.md）。
 *   一定要有上限：慢網路時引擎程式要下載半秒，等它讀完才上畫面（例如 <link rel="expect" blocking="render">）文字會晚 0.5 秒以上。
 * 站內換頁進來時不放。兩段程式都來自 generated/worker-src.ts（scripts/launcher/build-worker.mjs）
 */
export function InlineBoot({ unitKey, workerSrc, bootSrc }: { unitKey: string; workerSrc: string; bootSrc: string }) {
  const id = `${unitKey}-worker-src`;
  const [inHtml] = useState(() => typeof window === "undefined" || !!document.getElementById(id));
  if (!inHtml) return null;
  return (
    <>
      <script id={`${unitKey}-hold`} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: HOLD }} />
      <script type="text/plain" id={id} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: workerSrc }} />
      <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: bootSrc }} />
    </>
  );
}
