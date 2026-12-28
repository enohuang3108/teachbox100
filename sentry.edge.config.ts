// This file configures the initialization of Sentry for edge features (middleware, edge routes, and so on).
// The config you add here will be used whenever one of the edge features is loaded.
// Note that this config is unrelated to the Vercel Edge Runtime and is also required when running locally.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import { redactShare } from "@/lib/redact-share";
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://ff5cb4815d7638aa7ff62121d6e7c704@o4512135809073152.ingest.us.sentry.io/4512135829913600",

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: 1,

  // 分享設定的請求內容有學生名單
  dataCollection: { httpBodies: [] },
  beforeSendSpan: (span) => redactShare(span),
});
// 錯誤、效能紀錄與錄影都會經過
Sentry.addEventProcessor((event) => redactShare(event));
