// token 只能在伺服器用
import "server-only";
import { clientKey } from "@/lib/short-link";
import { amountOf, type Cups } from "@/lib/sponsor";
import { Redis } from "@upstash/redis";
import { randomBytes } from "node:crypto";

const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL ?? "";
const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
const redis = new Redis({ url, token, retry: { retries: 1 } });

// 本機、beta、正式站共用同一個 Redis：key 帶環境名稱，測試的贊助才不會出現在正式站
const ENV = process.env.VERCEL_ENV ?? "development";
const LIVE = ENV === "production";
const orderKey = (id: string) => `sponsor:${ENV}:order:${id}`;
/** 付過錢的都在這個 hash：訂單編號 → { name, cups, at, hidden? }。要拿掉某個名字用 scripts/sponsors.mjs */
const WALL = `sponsor:${ENV}:wall`;
const DAY = 60 * 60 * 24;

export type Order = { cups: Cups; amount: number; name: string; at: number; paid?: boolean };
type WallEntry = { name: string; cups: number; at: number; hidden?: boolean };

const isId = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f]{24}$/.test(id);

/** 訂單編號是隨機的，猜不到別人的；PAYUNi 限 25 個字以內 */
export async function createOrder(cups: Cups, name: string) {
  const id = randomBytes(12).toString("hex"), amount = amountOf(cups);
  await redis.set(orderKey(id), { cups, amount, name, at: Date.now() } satisfies Order, { ex: 14 * DAY });
  return { id, amount };
}

export const findOrder = async (id: unknown) => (isId(id) ? redis.get<Order>(orderKey(id)) : null);

/** 標成已付款並記上名字。背景通知與前景返回都會叫，同一筆叫幾次都只算一次 */
export async function settleOrder(id: string, amount: number): Promise<"ok" | "unknown" | "mismatch"> {
  const order = await findOrder(id);
  if (!order) return "unknown";
  if (order.amount !== amount) return "mismatch";
  if (order.paid) return "ok";
  const tx = redis.multi();
  tx.hsetnx(WALL, id, { name: order.name, cups: order.cups, at: Date.now() } satisfies WallEntry);
  tx.set(orderKey(id), { ...order, paid: true } satisfies Order, { ex: 30 * DAY });
  if (!LIVE) tx.expire(WALL, 30 * DAY);
  await tx.exec();
  return "ok";
}

/** 廣場上的一個人。ids 是他的每一筆訂單，最早的在最後 */
export type Sponsor = { ids: string[]; name: string; cups: number };

/** 請過咖啡的人，最近請的在前。同一個名字算同一個人、杯數加起來；沒留名字或名字被藏起來的，一筆算一個人 */
export async function listSponsors(limit = 60): Promise<{ total: number; sponsors: Sponsor[] }> {
  if (!url) return { total: 0, sponsors: [] };
  const all = Object.entries((await redis.hgetall<Record<string, WallEntry>>(WALL)) ?? {});
  const people = new Map<string, Sponsor>();
  for (const [id, s] of all.sort(([, a], [, b]) => b.at - a.at)) {
    const name = s.hidden ? "" : s.name, key = name ? `name:${name.toLowerCase()}` : id, known = people.get(key);
    if (known) {
      known.ids.push(id);
      known.cups += s.cups;
    } else people.set(key, { ids: [id], name, cups: s.cups });
  }
  return { total: people.size, sponsors: [...people.values()].slice(0, limit) };
}

/** 每個 IP 每分鐘最多建 10 筆 */
export async function allowCheckout(ip: string): Promise<boolean> {
  const key = `sponsor-rate:${clientKey(ip)}`;
  const [count] = await redis.pipeline().incr(key).expire(key, 60, "NX").exec<[number, number]>();
  return count <= 10;
}
