const CODE = /(\/s\/|\/api\/share\/|\bshare(?::|%3A)|(?:#|%23)share(?:=|%3D))[A-Za-z0-9]{8}(?![A-Za-z0-9])/g;
// 題庫代碼 6 碼：/b/、#bank=、快取的 tag、送出的內容，還有資料庫錯誤訊息的 Key (code)=(…)
const BANK_CODE = /(\/b\/|(?:#|%23)bank(?:=|%3D)|\bbank-code(?::|%3A)|"code\\?":\s*\\?"|\(code\)=\()[A-Za-z0-9]{6}(?![A-Za-z0-9])/g;
// 信箱：畫面元素的 aria-label、title 會跟著點擊紀錄送出去
const EMAIL = /[\w.+-]+(?:@|%40)(?:[\w-]+\.)+[a-z]{2,}/gi;
const CONTENT = /setup=[\w-]+/g;
// 點擊紀錄寫成 button[aria-label="編輯三年二班"]：班級、題庫、課程的名稱是老師取的，有時就是人名。留下是哪種按鈕就好
const LABEL = /\[(aria-label|title|alt)="[\s\S]*?"\]/g;
const LABELS = ["aria-label", "title", "alt"];

const clean = (text: string) => text.replace(CODE, "$1[code]").replace(BANK_CODE, "$1[code]").replace(CONTENT, "setup=[content]").replace(EMAIL, "[email]").replace(LABEL, "[$1]");

/**
 * 拿到分享代碼就看得到裡面的名單、拿到題庫代碼就讀得到題庫，送去 Sentry、PostHog 之前先遮掉。直接改傳進來的物件。
 * sdkProcessingMetadata 是 Sentry 自己用的活物件，不會送出去，別走進去。
 */
export function redactShare<T>(value: T, seen = new WeakSet<object>()): T {
  if (typeof value === "string") return clean(value) as T;
  if (typeof value !== "object" || value === null || seen.has(value)) return value;
  seen.add(value);
  const object = value as Record<string, unknown>;
  for (const key of Object.keys(object)) {
    if (key === "sdkProcessingMetadata") continue;
    // 錄影的點擊紀錄把屬性拆成一格一格
    const attributes = key === "attributes" ? (object[key] as Record<string, unknown> | null) : null;
    if (attributes && typeof attributes === "object") for (const name of LABELS) if (typeof attributes[name] === "string") attributes[name] = "[label]";
    const next = redactShare(object[key], seen);
    if (next !== object[key]) object[key] = next;
  }
  return value;
}
