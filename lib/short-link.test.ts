import { beforeEach, describe, expect, it, vi } from "vitest";
// vi.mock 會被提到檔案最上面，這個 import 拿到的是接上假 Redis 的版本
import {
  allowAction,
  allowGuess,
  allowRequest,
  allowWrite,
  extendShortLink,
  peekShortLink,
  refundGuess,
  BYTES_PER_DAY,
  clientKey,
  IP_BYTES_PER_DAY,
  PER_MINUTE,
} from "./short-link";

vi.mock("server-only", () => ({}));

// 記憶體版 Redis：只實作 short-link.ts 用到的指令，TTL 以秒數直接存，不跑真時間
const store = new Map<string, { value: unknown; ttl: number }>();
vi.mock("@upstash/redis", () => {
  const ops = {
    get: (k: string) => store.get(k)?.value ?? null,
    ttl: (k: string) => store.get(k)?.ttl ?? -2,
    incrby: (k: string, by: number) => {
      const e = store.get(k) ?? { value: 0, ttl: -1 };
      e.value = Number(e.value) + by;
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
        incrby: (k: string, by: number) => (queue.push(() => ops.incrby(k, by)), p),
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

describe("建立次數與寫入量", () => {
  it(`一分鐘第 ${PER_MINUTE + 1} 次起擋下，別的 IP 不受影響，計數器會過期`, async () => {
    const results = [];
    for (let i = 0; i <= PER_MINUTE; i++) results.push(await allowRequest("1.2.3.4"));
    expect(results).toEqual([...Array(PER_MINUTE).fill(true), false]);
    expect(await allowRequest("5.6.7.8")).toBe(true);
    expect([...store.values()].every((e) => e.ttl === 60)).toBe(true);
  });

  it("一個 IP 一天的量用完就擋到明天，而且不會用掉別人的", async () => {
    expect(await allowWrite("1.2.3.4", IP_BYTES_PER_DAY)).toBe(true);
    for (let i = 0; i < 12; i++) expect(await allowWrite("1.2.3.4", BYTES_PER_DAY)).toBe(false);
    expect(await allowWrite("5.6.7.8", 100)).toBe(true);
  });

  it("全站一天的量用完，誰都不能再建", async () => {
    for (let i = 0; i < BYTES_PER_DAY / IP_BYTES_PER_DAY; i++) {
      expect(await allowWrite(`10.0.0.${i}`, IP_BYTES_PER_DAY)).toBe(true);
    }
    expect(await allowWrite("5.6.7.8", 1)).toBe(false);
  });

  it("猜題庫代碼：查到的還回去，猜錯的一天 300 次就擋", async () => {
    for (let i = 0; i < 400; i++) {
      expect(await allowGuess("1.2.3.4")).toBe(true);
      await refundGuess("1.2.3.4");
    }
    for (let i = 0; i < 300; i++) expect(await allowGuess("1.2.3.4")).toBe(true);
    expect(await allowGuess("1.2.3.4")).toBe(false);
    expect(await allowGuess("5.6.7.8")).toBe(true);
  });

  it("一個人狂按只擋自己，不會用掉全站的量", async () => {
    let ok = 0;
    for (let i = 0; i < 1_000; i++) if (await allowAction("sharing", "u1")) ok++;
    expect(ok).toBe(30);
    expect([...store].find(([key]) => /^sharing-day:[^:]+$/.test(key))?.[1].value).toBe(30);
    expect(await allowAction("sharing", "u2")).toBe(true);
  });

  it("IPv6 同一段算同一個來源", () => {
    const key = clientKey("2001:db8:1:2:aaaa:bbbb:cccc:dddd");
    expect(clientKey("2001:0DB8:1:2::1")).toBe(key);
    expect(clientKey("2001:db8:1:3::1")).not.toBe(key);
    expect(clientKey("2001:db8::1")).toBe("2001:db8:0:0");
    expect(clientKey("1.2.3.4")).toBe("1.2.3.4");
  });
});
