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

/** 每個 IP 每分鐘最多建 5 個，免費空間不被灌爆（學校共用對外 IP 時是全校共用這 5 次） */
export const RATE_LIMIT = 5;
export async function allowCreate(ip: string): Promise<boolean> {
  const key = `share-rate:${ip}`;
  // 同一個請求送出：分成兩次的話，INCR 成功、EXPIRE 失敗會讓這個 IP 永遠被擋
  const [count] = await redis
    .pipeline()
    .incr(key)
    .expire(key, 60, "NX")
    .exec<[number, number]>();
  return count <= RATE_LIMIT;
}
