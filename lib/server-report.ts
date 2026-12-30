import type { ErrorEvent } from "@sentry/nextjs";

/** 同一個地方一分鐘送一筆：資料庫斷線時每個請求都會出錯，不要一下就把一個月的額度用完 */
const GAP = 60_000;
const sent = new Map<string, number>();

/**
 * 我們自己接住、只寫了 console.error 的伺服器錯誤，也送到 Sentry（sentry.server.config.ts 的 beforeSend）。
 * 只收 `[同步] …` 這種開頭有名字的；Next 與套件印的不收，資料庫閒置斷線是常態也不收。
 * console.error 後面帶的東西（訂單編號、整個錯誤物件）不送，只留開頭那句與錯誤本身。
 */
export function fromConsole(event: ErrorEvent, now = Date.now()): ErrorEvent | null {
  if (event.logger !== "console") return event;
  const first = String((event.extra?.arguments as unknown[] | undefined)?.[0] ?? "");
  const place = first.match(/^\[([\w-]+)\] /)?.[1];
  if (!place || place === "db") return null;
  if (now - (sent.get(first) ?? -GAP) < GAP) return null;
  sent.set(first, now);
  const { arguments: _, ...extra } = event.extra ?? {};
  // console 的操作紀錄裡有一模一樣的整個錯誤物件
  const breadcrumbs = event.breadcrumbs?.filter((b) => b.category !== "console");
  return { ...event, breadcrumbs, ...(event.message !== undefined && { message: first }), extra, tags: { ...event.tags, feature: "server", place }, fingerprint: ["server", first] };
}
