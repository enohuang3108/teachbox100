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

/** 這一分鐘的次數還要幾秒才歸零；沒超過是 0。只是給倒數用的，查不到就當一分鐘，不能讓「太頻繁」變成錯誤 */
async function secondsLeft(key: string, limit: number) {
  try {
    const [now, ttl] = await redis.pipeline().get(key).ttl(key).exec<[number | null, number]>();
    return Number(now ?? 0) > limit ? Math.max(1, ttl) : 0;
  } catch {
    return 60;
  }
}
export const requestWait = async (ip: string) => Math.max(1, await secondsLeft(`share-rate:${clientKey(ip)}`, PER_MINUTE));

/** 真的要寫進資料庫才扣。先過 IP 這關才算進全站的量，一個人狂送才不會讓大家都不能分享 */
export async function allowWrite(ip: string, bytes: number) {
  const day = new Date().toISOString().slice(0, 10);
  if ((await count(`share-bytes:${day}:${clientKey(ip)}`, bytes, DAY)) > IP_BYTES_PER_DAY) return false;
  return (await count(`share-bytes:${day}`, bytes, DAY)) <= BYTES_PER_DAY;
}

/** 用題庫代碼讀題庫：全校共用一個對外 IP，要夠一整個學校同時打開設定頁 */
export const allowCodeRead = async (ip: string) => (await count(`code-read:${clientKey(ip)}`, 1, 60)) <= 120;

/**
 * 打開分享連結：隨機亂試代碼每次都會叫醒資料庫，要擋。全校共用一個對外 IP，跟讀代碼一樣多。
 * Redis 連不上時放行，老師的連結還是要打得開
 */
export const allowShareRead = (ip: string) => count(`share-read:${clientKey(ip)}`, 1, 60).then((n) => n <= 120, () => true);

/** 找共享題庫：全校共用一個對外 IP，跟讀代碼一樣多 */
export const allowSearch = async (ip: string) => (await count(`public-search:${clientKey(ip)}`, 1, 60)) <= 120;

const missKey = (ip: string) => `code-miss:${new Date().toISOString().slice(0, 10)}:${clientKey(ip)}`;
/** 全站一起算、每小時歸零：分散在很多 IP 的亂猜也擋得到，擋到正常老師時最多等一小時 */
const allMissKey = () => `code-miss-all:${new Date().toISOString().slice(0, 13)}`;
export const MISSES_PER_IP = 300;
export const MISSES_PER_HOUR = 1_000;
/**
 * 猜代碼之前先當成猜錯扣一次，查到了再還：同時送很多個也猜不超過。
 * 一個 IP 用完就擋（no），而且不會再算進全站的量；全站用完只回快取裡已經有的代碼（cached）。
 */
export async function allowGuess(ip: string): Promise<"yes" | "cached" | "no"> {
  if ((await count(missKey(ip), 1, DAY)) > MISSES_PER_IP) return "no";
  return (await count(allMissKey(), 1, 60 * 60)) > MISSES_PER_HOUR ? "cached" : "yes";
}
export async function refundGuess(ip: string) {
  await count(missKey(ip), -1, DAY);
  await count(allMissKey(), -1, 60 * 60);
}

const changeKey = (mark: string) => `changed:${mark}`;
/** 題庫幾點變動過（lib/library/cached.ts）。留一天，比任何一筆快取都久 */
export async function noteChanged(marks: string[]) {
  const pipeline = redis.pipeline();
  for (const mark of marks) pipeline.set(changeKey(mark), Date.now(), { ex: DAY });
  await pipeline.exec();
}
/** 沒變動過的是 0 */
export const changedAt = async (marks: string[]) => (marks.length ? (await redis.mget<(number | null)[]>(...marks.map(changeKey))).map((at) => at ?? 0) : []);

/** 會寫資料庫的小動作。先過個人這關才算進全站的量，一個人狂按不會讓大家都不能用 */
const ACTIONS = {
  sharing: { minute: 30, day: 300, everyone: 20_000 },
  link: { minute: 20, day: 200, everyone: 10_000 },
  report: { minute: 5, day: 20, everyone: 2_000 },
};
export async function allowAction(action: keyof typeof ACTIONS, userId: string) {
  const { minute, day, everyone } = ACTIONS[action];
  const today = new Date().toISOString().slice(0, 10);
  if ((await count(`${action}-rate:${userId}`, 1, 60)) > minute) return false;
  if ((await count(`${action}-day:${today}:${userId}`, 1, DAY)) > day) return false;
  return (await count(`${action}-day:${today}`, 1, DAY)) <= everyone;
}

/** 被 allowAction 擋下時：幾秒後可以再試；0 是今天的量用完了 */
export const actionWait = (action: keyof typeof ACTIONS, userId: string) => secondsLeft(`${action}-rate:${userId}`, ACTIONS[action].minute);

/** 同一個來源對同一份，這麼久以內重複開始只算一局 */
const PLAY_GAP = 5 * 60;
export const PLAYS_PER_SOURCE = 200;
export const PLAYS_PER_DAY = 20_000;
/** source 是雜湊過的帳號或 IP */
export const firstPlay = async (source: string, id: string) => (await redis.set(`play:${source}:${id}`, 1, { nx: true, ex: PLAY_GAP })) !== null;
export async function allowPlay(source: string) {
  const day = new Date().toISOString().slice(0, 10);
  if ((await count(`play-day:${day}:${source}`, 1, DAY)) > PLAYS_PER_SOURCE) return false;
  return (await count(`play-day:${day}`, 1, DAY)) <= PLAYS_PER_DAY;
}
/** 哪幾個小時有東西還沒寫回資料庫。這兩種 key 不設期限，沒寫回去就一直留著 */
const PLAY_HOURS = "play-hours";
const playsKey = (hour: string) => `plays:${hour}`;
export async function addPlay(id: string) {
  const hour = new Date().toISOString().slice(0, 13);
  await redis.pipeline().hincrby(playsKey(hour), id, 1).sadd(PLAY_HOURS, hour).exec();
}
/** 一小時最多讓一個請求去寫回 */
export const claimFlush = async () => (await redis.set("play-flush", 1, { nx: true, ex: 60 * 60 })) !== null;
/** 已經結束的那幾個小時：多等 5 分鐘，正在加的都加完了，之後不會再變 */
export const closedHours = async () => (await redis.smembers(PLAY_HOURS)).filter((hour) => Date.parse(`${hour}:00:00Z`) + 65 * 60_000 < Date.now());
export const playsOf = async (hour: string) => (await redis.hgetall<Record<string, number>>(playsKey(hour))) ?? {};
export async function dropHour(hour: string) {
  await redis.pipeline().srem(PLAY_HOURS, hour).expire(playsKey(hour), 60).exec();
}

/** 全站一天的同步量；一般一位老師一天幾十 KB */
export const SYNC_BYTES_PER_DAY = 500_000_000;
/** 一個帳號每分鐘同步 30 次、一天送 20 MB。個人用完的不算進全站 */
export async function allowSync(userId: string, bytes: number) {
  if ((await count(`sync-rate:${userId}`, 1, 60)) > 30) return false;
  const day = new Date().toISOString().slice(0, 10);
  if ((await count(`sync-bytes:${day}:${userId}`, bytes, DAY)) > 20_000_000) return false;
  return (await count(`sync-bytes:${day}`, bytes, DAY)) <= SYNC_BYTES_PER_DAY;
}
