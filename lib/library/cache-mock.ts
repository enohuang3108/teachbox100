// 測試用的假 next/cache 與變動紀錄。照 Next 的規則：丟錯的不存；過期的先回舊的，不會自己不見；revalidateTag 清掉有那個 tag 的
const store = new Map<string, { tags: string[]; value: unknown }>();
const marks = new Map<string, number>();
const now = Date.now.bind(Date);
let ahead = 0;
Date.now = () => now() + ahead;
/** 時間往前走 */
export const later = (ms: number) => void (ahead += ms);

export const unstable_cache = (run: () => Promise<unknown>, keys: string[], { tags }: { tags: string[] }) => async () => {
  const key = keys.join();
  const hit = store.get(key);
  if (hit) return structuredClone(hit.value);
  const value = await run();
  store.set(key, { tags, value: structuredClone(value) });
  return value;
};
/** 設成 true：正在畫頁面。Next 不准這時候清快取，會丟錯 */
export const page = { rendering: false };
export const revalidateTag = (tag: string) => {
  if (page.rendering) throw new Error(`used "revalidateTag ${tag}" during render which is unsupported`);
  store.forEach((entry, key) => entry.tags.includes(tag) && store.delete(key));
};

/** 設成 true：下一次記變動時當作 Redis 斷線 */
export const redis = { failNext: false };
export const noteChanged = async (names: string[]) => {
  if (redis.failNext) {
    redis.failNext = false;
    throw new Error("redis down");
  }
  names.forEach((name) => marks.set(name, Date.now()));
};
export const changedAt = async (names: string[]) => names.map((name) => marks.get(name) ?? 0);
export function resetCache() {
  store.clear();
  marks.clear();
  redis.failNext = false;
  page.rendering = false;
  ahead = 0;
}

// 局數：照 short-link.ts 每小時一桶
export const plays = { claimed: false, buckets: new Map<string, Record<string, number>>() };
export const claimFlush = async () => !plays.claimed && (plays.claimed = true);
export const closedHours = async () => [...plays.buckets.keys()];
export const playsOf = async (hour: string) => plays.buckets.get(hour) ?? {};
export const dropHour = async (hour: string) => void plays.buckets.delete(hour);
