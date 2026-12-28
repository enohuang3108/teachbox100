const CODE = /(\/s\/|\/api\/share\/|\bshare(?::|%3A)|(?:#|%23)share(?:=|%3D))[A-Za-z0-9]{8}(?![A-Za-z0-9])/g;
const CONTENT = /setup=[\w-]+/g;

const clean = (text: string) => text.replace(CODE, "$1[code]").replace(CONTENT, "setup=[content]");

/**
 * 拿到分享代碼就看得到裡面的名單，送去 Sentry、PostHog 之前先遮掉。直接改傳進來的物件。
 * sdkProcessingMetadata 是 Sentry 自己用的活物件，不會送出去，別走進去。
 */
export function redactShare<T>(value: T, seen = new WeakSet<object>()): T {
  if (typeof value === "string") return clean(value) as T;
  if (typeof value !== "object" || value === null || seen.has(value)) return value;
  seen.add(value);
  const object = value as Record<string, unknown>;
  for (const key of Object.keys(object)) {
    if (key === "sdkProcessingMetadata") continue;
    const next = redactShare(object[key], seen);
    if (next !== object[key]) object[key] = next;
  }
  return value;
}
