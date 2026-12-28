import { beforeEach, describe, expect, it, vi } from "vitest";
// vi.mock 會被提到檔案最上面，這個 import 拿到的是接上假 Redis 的版本
import {
  allowCreate,
  extendShortLink,
  peekShortLink,
  RATE_LIMIT,
} from "./short-link";

vi.mock("server-only", () => ({}));

// 記憶體版 Redis：只實作 short-link.ts 用到的指令，TTL 以秒數直接存，不跑真時間
const store = new Map<string, { value: unknown; ttl: number }>();
vi.mock("@upstash/redis", () => {
  const ops = {
    get: (k: string) => store.get(k)?.value ?? null,
    ttl: (k: string) => store.get(k)?.ttl ?? -2,
    incr: (k: string) => {
      const e = store.get(k) ?? { value: 0, ttl: -1 };
      e.value = Number(e.value) + 1;
      store.set(k, e);
      return e.value;
    },
    expire: (k: string, sec: number, opt?: string) => {
      const e = store.get(k);
      if (!e) return 0;
      if (opt === "GT" && !(e.ttl === -1 || sec > e.ttl)) return 0;
      if (opt === "NX" && e.ttl !== -1) return 0;
      e.ttl = sec;
      return 1;
    },
  };
  class Redis {
    async expire(k: string, s: number, o?: string) {
      return ops.expire(k, s, o);
    }
    pipeline() {
      const queue: (() => unknown)[] = [];
      const p = {
        get: (k: string) => (queue.push(() => ops.get(k)), p),
        ttl: (k: string) => (queue.push(() => ops.ttl(k)), p),
        incr: (k: string) => (queue.push(() => ops.incr(k)), p),
        expire: (k: string, s: number, o?: string) => (
          queue.push(() => ops.expire(k, s, o)),
          p
        ),
        exec: async () => queue.map((f) => f()),
      };
      return p;
    }
  }
  return { Redis };
});

const DAY = 60 * 60 * 24;

beforeEach(() => store.clear());

describe("2026-12 以前的短連結", () => {
  const put = (days: number) => store.set("share:ABCDEFGH", { value: "monopoly#setup=AAA", ttl: days * DAY });

  it("讀出單元、內容與到期日；不存在回 null", async () => {
    put(100);
    const link = await peekShortLink("ABCDEFGH");
    expect(link).toMatchObject({ unit: "monopoly", hash: "setup=AAA" });
    expect(Math.round((link!.expiresAt - Date.now()) / 1000)).toBe(100 * DAY);
    expect(await peekShortLink("abcdefgh")).toBeNull();
  });

  it("打開時快到期的延到 30 天，剩很多天的不縮短，沒有的不會長出來", async () => {
    const inDays = (days: number) => Date.now() + days * DAY * 1000;
    put(1);
    await extendShortLink("ABCDEFGH", inDays(1));
    expect(store.get("share:ABCDEFGH")?.ttl).toBe(30 * DAY);
    put(100);
    await extendShortLink("ABCDEFGH", inDays(100));
    expect(store.get("share:ABCDEFGH")?.ttl).toBe(100 * DAY);
    await extendShortLink("abcdefgh", inDays(1));
    expect(store.has("share:abcdefgh")).toBe(false);
  });
});

describe("每分鐘建立次數", () => {
  it(`第 ${RATE_LIMIT + 1} 次起擋下，計數器 60 秒後清掉`, async () => {
    const results = [];
    for (let i = 0; i <= RATE_LIMIT; i++)
      results.push(await allowCreate("1.2.3.4"));
    expect(results).toEqual([...Array(RATE_LIMIT).fill(true), false]);
    expect(store.get("share-rate:1.2.3.4")?.ttl).toBe(60);
    expect(await allowCreate("5.6.7.8")).toBe(true);
  });
});
