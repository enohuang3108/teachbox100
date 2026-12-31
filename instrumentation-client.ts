// This file configures the initialization of Sentry on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import { noteEntered } from "@/lib/entered";
import { pageSettled } from "@/lib/page-settled";
import { redactShare } from "@/lib/redact-share";
import * as Sentry from "@sentry/nextjs";

// E2E 的 server 一律綁 127.0.0.1（playwright.config.ts），開發用 localhost；
// 用執行期判斷，因為 production 模式的 E2E 是拿預先 build 好的包，build 期環境變數帶不進來
const isE2E = window.location.hostname === "127.0.0.1";

Sentry.init({
  // E2E 送到不存在的主機，不會灌進正式專案；非 SaaS 網域也不走 /monitoring tunnel，
  // 要驗事件內容的測試攔 sentry.invalid 即可
  dsn: isE2E
    ? "https://e2e@sentry.invalid/1"
    : "https://ff5cb4815d7638aa7ff62121d6e7c704@o4512135809073152.ingest.us.sentry.io/4512135829913600",
  ...(isE2E && { environment: "e2e" }),

  // 本機 next dev 的錯誤在終端機就看得到，送上來只會跟正式站的混在一起
  enabled: process.env.NODE_ENV === "production",

  // 都是瀏覽器或環境自己的狀況，程式碼這端沒有可修的地方：
  // 換頁的 view transition 被使用者切走／縮放打斷、service worker 註冊時網路斷掉、
  // LINE 等 App 內建瀏覽器注入的腳本、Google 翻譯改了 DOM 讓 React 移除節點失敗
  ignoreErrors: [
    /view transition|Transition was (aborted|skipped)/i,
    /ServiceWorker|sw\.js load failed/,
    "window.webkit.messageHandlers",
    "The object can not be found here.",
  ],

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: 1,

  // Define how likely Replay events are sampled.
  // This sets the sample rate to be 10%. You may want this to be 100% while
  // in development and sample at a lower rate in production
  replaysSessionSampleRate: 0.1,

  // Define how likely Replay events are sampled when an error occurs.
  replaysOnErrorSampleRate: 1.0,

  // 分享設定的請求內容有學生名單
  dataCollection: { httpBodies: [] },
  beforeSendSpan: (span) => redactShare(span),
});
// 錯誤、效能紀錄與錄影都會經過
Sentry.addEventProcessor((event) => redactShare(event));

// 畫面錄製約 40 KB，等頁面到齊才載；錯誤回報從一開始就有。載不到就只是沒有錄影
if (process.env.NODE_ENV === "production")
  pageSettled
    .then(() => import("@/lib/sentry-replay"))
    .then(({ replayIntegration }) => Sentry.addIntegration(replayIntegration({
      // 重新整理的線索（lib/gl/stall-report.ts）量可能很多，不為它錄影
      beforeAddRecordingEvent: (event) => redactShare(event),
      beforeErrorSampling: (event) => event.tags?.phase !== "quick-reload",
    })))
    .catch(() => {});

export const onRouterTransitionStart = (...args: Parameters<typeof Sentry.captureRouterTransitionStart>) => {
  noteEntered();
  Sentry.captureRouterTransitionStart(...args);
};
