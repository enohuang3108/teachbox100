// 不是程式壞掉、但想知道有沒有發生的事，送一筆到 Sentry。
import * as Sentry from "@sentry/nextjs";

const pathOnly = (url: unknown) => { try { return new URL(String(url), location.origin).pathname; } catch { return ""; } };
/** 分享連結的 # 後面是名單、按鈕的說明有隊名：操作紀錄只留換頁的路徑，網址只留路徑 */
const scrub = (event: Sentry.Event): Sentry.Event => ({
  ...event,
  request: event.request && { ...event.request, url: location.origin + location.pathname, query_string: undefined, headers: { "User-Agent": navigator.userAgent } },
  breadcrumbs: event.breadcrumbs?.filter((b) => b.category === "navigation").map((b) => ({ ...b, data: { from: pathOnly(b.data?.from), to: pathOnly(b.data?.to) } })),
});

export function report(message: string, context: { level: "warning" | "info"; tags: Record<string, string>; fingerprint?: string[]; extra: Record<string, unknown> }) {
  Sentry.withScope((scope) => {
    scope.addEventProcessor(scrub);
    Sentry.captureMessage(message, context);
  });
}
