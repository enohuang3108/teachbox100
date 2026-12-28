// token 只能在伺服器用：被 client 元件 import 時 build 直接失敗
import "server-only";
import { Redis } from "@upstash/redis";

// Vercel Marketplace 接的 Upstash 給 KV_*，直接在 Upstash 建的給 UPSTASH_*
const redis = new Redis({
  url: process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL ?? "",
  token:
    process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "",
});

const DAY = 60 * 60 * 24;
// 快到期時有人打開，就從那次起再留 1 個月
const OPEN_GRACE = 30 * DAY;

/** 2026-12 以前建立的短連結，現在只讀不寫；新的在 lib/shares.ts */
export async function peekShortLink(id: string) {
  const [target, ttl] = await redis
    .pipeline()
    .get<string>(`share:${id}`)
    .ttl(`share:${id}`)
    .exec<[string | null, number]>();
  if (!target) return null;
  const [unit, hash = ""] = target.split("#");
  return { unit, hash, expiresAt: Date.now() + ttl * 1000 };
}

/** 剩不到 1 個月時有人打開就延到 1 個月；新連結沒有這個 key，什麼都不會發生 */
export async function extendShortLink(id: string, expiresAt: number) {
  if (expiresAt < Date.now() + OPEN_GRACE * 1000) await redis.expire(`share:${id}`, OPEN_GRACE, "GT");
}

/** 每個 IP 每分鐘最多建 5 個（學校共用對外 IP 時是全校共用這 5 次） */
export const PER_MINUTE = 5;
/** 每個 IP 一天寫進資料庫的量；一般一份約 2 KB，放滿照片的翻牌約 230 KB */
export const IP_BYTES_PER_DAY = 3_000_000;
/** 全站一天的量。免費空間 1 GB，被灌也要一個月才會滿 */
export const BYTES_PER_DAY = 30_000_000;

/** 計數並回傳現在的數字。同一個請求送出：分開的話，加完數字卻沒設到期限會永遠擋住 */
async function count(key: string, by: number, seconds: number) {
  const [now] = await redis.pipeline().incrby(key, by).expire(key, seconds, "NX").exec<[number, number]>();
  return now;
}

/** IPv6 一個用戶分到一整段（/64），換後半段就是新位址，所以只看前半段 */
export function clientKey(ip: string) {
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.split("::");
  const left = head.split(":").filter(Boolean);
  const right = tail?.split(":").filter(Boolean) ?? [];
  const groups = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return groups.slice(0, 4).map((g) => g.toLowerCase().replace(/^0+(?=.)/, "")).join(":");
}

export const allowRequest = async (ip: string) => (await count(`share-rate:${clientKey(ip)}`, 1, 60)) <= PER_MINUTE;

/** 真的要寫進資料庫才扣。先過 IP 這關才算進全站的量，一個人狂送才不會讓大家都不能分享 */
export async function allowWrite(ip: string, bytes: number) {
  const day = new Date().toISOString().slice(0, 10);
  if ((await count(`share-bytes:${day}:${clientKey(ip)}`, bytes, DAY)) > IP_BYTES_PER_DAY) return false;
  return (await count(`share-bytes:${day}`, bytes, DAY)) <= BYTES_PER_DAY;
}

/** 用題庫代碼讀題庫：全校共用一個對外 IP，要夠一整個學校同時打開設定頁 */
export const allowCodeRead = async (ip: string) => (await count(`code-read:${clientKey(ip)}`, 1, 60)) <= 120;

const missKey = (ip: string) => `code-miss:${new Date().toISOString().slice(0, 10)}:${clientKey(ip)}`;
/** 先當成猜錯扣一次，查到了再還：同時送很多個也猜不超過。一天 300 次，對 3.9 億種代碼等於猜不中 */
export const allowGuess = async (ip: string) => (await count(missKey(ip), 1, DAY)) <= 300;
export const refundGuess = (ip: string) => count(missKey(ip), -1, DAY);

/** 會寫資料庫的小動作。先過個人這關才算進全站的量，一個人狂按不會讓大家都不能用 */
const ACTIONS = {
  sharing: { minute: 30, day: 300, everyone: 20_000 },
};
export async function allowAction(action: keyof typeof ACTIONS, userId: string) {
  const { minute, day, everyone } = ACTIONS[action];
  const today = new Date().toISOString().slice(0, 10);
  if ((await count(`${action}-rate:${userId}`, 1, 60)) > minute) return false;
  if ((await count(`${action}-day:${today}:${userId}`, 1, DAY)) > day) return false;
  return (await count(`${action}-day:${today}`, 1, DAY)) <= everyone;
}

/** 一個帳號每分鐘同步 30 次、一天送 20 MB */
export async function allowSync(userId: string, bytes: number) {
  if ((await count(`sync-rate:${userId}`, 1, 60)) > 30) return false;
  return (await count(`sync-bytes:${new Date().toISOString().slice(0, 10)}:${userId}`, bytes, DAY)) <= 20_000_000;
}
