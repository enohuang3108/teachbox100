// This file configures the initialization of Sentry on the server.
// The config you add here will be used whenever the server handles a request.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import { redactShare } from "@/lib/redact-share";
import { fromConsole } from "@/lib/server-report";
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://ff5cb4815d7638aa7ff62121d6e7c704@o4512135809073152.ingest.us.sentry.io/4512135829913600",

  // 本機開發與自動測試的錯誤在終端機就看得到，送上來會混進老師遇到的
  enabled: process.env.NODE_ENV === "production" && process.env.SENTRY_ENVIRONMENT !== "e2e",

  // 我們接住的錯誤（同步、分享、付款）老師只看到「請再試一次」，這裡要收得到
  integrations: [Sentry.captureConsoleIntegration({ levels: ["error"] })],
  beforeSend: (event) => fromConsole(event),

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: 1,

  // 分享設定的請求內容有學生名單
  dataCollection: { httpBodies: [] },
  beforeSendSpan: (span) => redactShare(span),
});
// 錯誤、效能紀錄與錄影都會經過
Sentry.addEventProcessor((event) => redactShare(event));
