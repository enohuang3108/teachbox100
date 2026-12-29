/** 一杯多少元。畫面與結帳都讀這裡，改價只改這一個數字 */
export const CUP_PRICE = 50;
export const CUP_OPTIONS = [1, 3, 5, 10] as const;
export type Cups = (typeof CUP_OPTIONS)[number];

export const amountOf = (cups: Cups) => cups * CUP_PRICE;

/** 表單來的杯數；不是這幾種就當沒有 */
export const parseCups = (value: unknown): Cups | null =>
  CUP_OPTIONS.find((n) => n === value) ?? null;

export const NAME_MAX = 12;

/** 會公開在畫面上的名字：拿掉看不見的字元與疊很多層的附加符號，最多 12 個字 */
export function cleanName(value: unknown): string {
  if (typeof value !== "string") return "";
  const text = value
    .slice(0, 200)
    .normalize("NFC")
    .replace(/\s+/gu, " ")
    .replace(/\p{C}/gu, "")
    .replace(/(\p{M}{2})\p{M}+/gu, "$1")
    .trim();
  return Array.from(text).slice(0, NAME_MAX).join("").trim();
}

/** 廣場上的一個小人：同一個名字是同一個人，cups 是加起來的杯數。look 是第幾套衣服，mine 是正在看的這個人剛加入的 */
export type Walker = { name: string; cups: number; look: number; mine?: boolean };

const LOOKS = 8;
/** 衣服照第一筆訂單的編號決定：感謝頁看到的小人，之後在廣場上還是同一個 */
export const lookOf = (id: string) => Number.parseInt(id.slice(0, 6), 16) % LOOKS;
