import "server-only";
import { changedAt, noteChanged } from "@/lib/short-link";
import { revalidateTag, unstable_cache } from "next/cache";

/** 變動之後這麼久以內開始的讀取都不留用：涵蓋讀到一半的、與各台伺服器時鐘的誤差 */
const SETTLE = 60_000;

/** 快取裡沒有，而這次不准查資料庫 */
export class NotCached extends Error {}

/**
 * 讀過的留著，不用一直叫醒資料庫。只靠 revalidateTag 不夠：關閉分享之前就開始的讀取，
 * 可能在清掉之後才把舊的存回來。所以剛變動的一分鐘內直接查、不留；之後用新的 key（帶上次變動的時間），以前存的都碰不到。
 * 這裡不能清快取：/s/ 頁面畫到一半會讀到這裡，Next 不准在那時候 revalidateTag，會變成「暫時打不開」。
 * mark 是變動紀錄的名字，不能含代碼（會出現在 Redis 的錯誤訊息裡）；changed 給一次問很多筆的先查好再傳進來。
 */
export async function cached<T>({ key, mark, changed, maxAge, cachedOnly = false }: { key: string[]; mark: string; changed?: number; maxAge: number; cachedOnly?: boolean }, read: () => Promise<T>): Promise<T> {
  const last = changed ?? (await changedAt([mark]))[0];
  const direct = () => {
    if (cachedOnly) throw new NotCached();
    return read();
  };
  if (Date.now() < last + SETTLE) return direct();
  const found = await unstable_cache(
    async () => {
      const at = Date.now();
      return { at, value: await direct() };
    },
    [...key, String(last)],
    { tags: [mark], revalidate: maxAge },
  )();
  // 過期時 Next 會先回舊的、背景再重查：太舊的不用
  return found.at >= last + SETTLE && Date.now() - found.at <= maxAge * 1000 ? found.value : direct();
}

/** 變動 commit 之後叫。Redis 記不進去會丟錯：讓呼叫的人重試，不能當成已經失效 */
export async function changed(marks: string[]) {
  if (!marks.length) return;
  await noteChanged(marks);
  marks.forEach((mark) => revalidateTag(mark));
}
