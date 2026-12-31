/** 整批存教材的請求帶這個標頭：service worker 看到就直接問伺服器（app/sw.ts） */
export const FRESH_COPY = "x-offline-copy";
const CACHE = "offline-assets";
/** 同時抓幾個：學校網路慢，別把正在上課的那一頁擠掉 */
const AT_ONCE = 6;

/**
 * 一個一個存，回傳沒存到的有幾個、為什麼（HTTP 狀態，或 TypeError 斷線、QuotaExceededError 空間不夠）。以前用 cache.addAll 是全有全無：
 * 三百多個檔只要斷一個，已經下載的也全部丟掉。沒變的檔伺服器回 304，重來一次不花流量。
 */
export async function storeOffline(urls: string[]) {
  const cache = await caches.open(CACHE);
  const left = [...urls];
  let lost = 0;
  const why: Record<string, number> = {};
  const work = async () => {
    for (let url = left.shift(); url; url = left.shift())
      try {
        const res = await fetch(url, { headers: { [FRESH_COPY]: "1" } });
        if (!res.ok) throw new Error(String(res.status));
        await cache.put(url, res);
      } catch (error) {
        lost++;
        const reason = /^\d+$/.test((error as Error).message) ? (error as Error).message : (error as Error).name;
        why[reason] = (why[reason] ?? 0) + 1;
      }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return { lost, why };
}
