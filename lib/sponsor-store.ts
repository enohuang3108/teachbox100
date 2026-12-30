// token 只能在伺服器用
import "server-only";
import { db } from "@/lib/db";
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
const failedKey = (id: string) => `${orderKey(id)}:failed`;
/**
 * 付過錢的名單在 Neon 的 sponsors，跟老師的資料一起備份。這個 hash 是還沒搬過去的：
 * 改放 Neon 以前的，和付款那一刻 Neon 連不上的。讀名單時補進 Neon，補過的留著不刪（重補不會重複，也不會蓋掉）。
 */
const WALL = `sponsor:${ENV}:wall`;
const DAY = 60 * 60 * 24;

export type Order = { cups: Cups; amount: number; name: string; at: number; paid?: boolean; };
type WallEntry = { name: string; cups: number; at: number; hidden?: boolean };

const isId = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f]{24}$/.test(id);

/** 訂單編號是隨機的，猜不到別人的；PAYUNi 限 25 個字以內 */
export async function createOrder(cups: Cups, name: string) {
  const id = randomBytes(12).toString("hex"), amount = amountOf(cups);
  await redis.set(orderKey(id), { cups, amount, name, at: Date.now() } satisfies Order, { ex: 14 * DAY });
  return { id, amount };
}

export const findOrder = async (id: unknown) => (isId(id) ? redis.get<Order>(orderKey(id)) : null);

/** 記進 Neon；已經有的不動，時間與有沒有藏起來都照原本的 */
async function record(entries: Record<string, WallEntry>) {
  const rows = Object.entries(entries).map(([id, { name, cups, at, hidden = false }]) => ({ id, name, cups, at: new Date(at).toISOString(), hidden }));
  await db().query(
    `insert into sponsors (order_id, env, name, cups, paid_at, hidden)
     select id, $1, name, cups, at, hidden from jsonb_to_recordset($2::jsonb) as r(id text, name text, cups smallint, at timestamptz, hidden boolean)
     on conflict do nothing`,
    [ENV, JSON.stringify(rows)],
  );
  // 測試的贊助不用一直留著
  if (!LIVE) await db().query("delete from sponsors where env = $1 and paid_at < now() - interval '30 days'", [ENV]);
}

/** 標成已付款並記上名字。背景通知與前景返回都會叫，同一筆叫幾次都只算一次 */
export async function settleOrder(id: string, amount: number): Promise<"ok" | "unknown" | "mismatch"> {
  const order = await findOrder(id);
  if (!order) return "unknown";
  if (order.amount !== amount) return "mismatch";
  if (order.paid) return "ok";
  const entry: WallEntry = { name: order.name, cups: order.cups, at: Date.now() };
  // 名字先記好才標成已付款：反過來的話，中間斷掉就再也不會補
  try {
    await record({ [id]: entry });
  } catch (error) {
    console.error("[sponsor] neon down, kept in redis", error);
    await redis.hsetnx(WALL, id, entry);
    if (!LIVE) await redis.expire(WALL, 30 * DAY);
  }
  await redis.set(orderKey(id), { ...order, paid: true } satisfies Order, { ex: 30 * DAY });
  return "ok";
}

/** 銀行說沒有付成功：等結果的那一頁才不會一直等 */
export async function failOrder(id: string) {
  // 另外記一筆，不改訂單：同時有付款成功的通知進來時，才不會蓋掉已付款
  if (await findOrder(id)) await redis.set(failedKey(id), 1, { ex: 14 * DAY });
}
export const hasFailed = async (id: string) => (await redis.get(failedKey(id))) !== null;

/** 廣場上的一個人。ids 是他的每一筆訂單，最早的在最後 */
export type Sponsor = { ids: string[]; name: string; cups: number };

/** 請過咖啡的人，最近請的在前。同一個名字算同一個人、杯數加起來；沒留名字或名字被藏起來的，一筆算一個人 */
export async function listSponsors(limit = 60): Promise<{ total: number; sponsors: Sponsor[] }> {
  if (!process.env.DATABASE_URL) return { total: 0, sponsors: [] };
  // Redis 讀不到不影響已經在 Neon 的，下次再補
  const late = url ? await redis.hgetall<Record<string, WallEntry>>(WALL).catch(() => null) : null;
  if (late) await record(late);
  const { rows } = await db().query<{ id: string; name: string; cups: number; hidden: boolean }>(
    "select order_id as id, name, cups, hidden from sponsors where env = $1 order by paid_at desc, order_id",
    [ENV],
  );
  const people = new Map<string, Sponsor>();
  for (const { id, ...s } of rows) {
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
