import { beforeEach, describe, expect, it, vi } from "vitest";
import { createOrder, findOrder, listSponsors, settleOrder } from "./sponsor-store";

// 記憶體版的 Redis，只做用到的幾個指令
const db = vi.hoisted(() => {
  process.env.KV_REST_API_URL = "https://redis.test"; // 模組一載入就會讀
  return { kv: new Map<string, unknown>(), hash: new Map<string, Map<string, unknown>>() };
});
vi.mock("server-only", () => ({}));
vi.mock("@upstash/redis", () => ({
  Redis: class {
    set = async (k: string, v: unknown) => void db.kv.set(k, structuredClone(v));
    get = async (k: string) => db.kv.get(k) ?? null;
    hgetall = async (k: string) => (db.hash.has(k) ? Object.fromEntries(db.hash.get(k)!) : null);
    multi = () => {
      const jobs: (() => void)[] = [];
      return {
        hsetnx: (k: string, f: string, v: unknown) => jobs.push(() => {
          const h = db.hash.get(k) ?? new Map();
          db.hash.set(k, h);
          if (!h.has(f)) h.set(f, v);
        }),
        set: (k: string, v: unknown) => jobs.push(() => db.kv.set(k, v)),
        expire: () => jobs.push(() => {}),
        exec: async () => jobs.forEach((job) => job()),
      };
    };
  },
}));

beforeEach(() => {
  db.kv.clear();
  db.hash.clear();
});

describe("贊助訂單", () => {
  it("編號符合 PAYUNi 的規定，金額照杯數", async () => {
    const { id, amount } = await createOrder(3, "小明老師");
    expect(id).toMatch(/^[A-Za-z0-9_-]{1,25}$/);
    expect(amount).toBe(150);
    expect(await findOrder(id)).toMatchObject({ cups: 3, name: "小明老師" });
  });

  it("沒付款的名字不會出現；付了才出現，同一筆通知幾次都只有一個", async () => {
    const { id, amount } = await createOrder(1, "小明老師");
    expect(await listSponsors()).toEqual({ total: 0, sponsors: [] });
    expect(await settleOrder(id, amount)).toBe("ok");
    expect(await settleOrder(id, amount)).toBe("ok");
    expect(await listSponsors()).toEqual({ total: 1, sponsors: [{ ids: [id], name: "小明老師", cups: 1 }] });
    expect((await findOrder(id))?.paid).toBe(true);
  });

  it("金額對不上、沒有這筆訂單都不算付款", async () => {
    const { id } = await createOrder(5, "小明老師");
    expect(await settleOrder(id, 1)).toBe("mismatch");
    expect(await settleOrder(id, NaN)).toBe("mismatch");
    expect(await settleOrder("0".repeat(24), 300)).toBe("unknown");
    expect(await settleOrder("../../share:abc", 300)).toBe("unknown");
    expect(await listSponsors()).toEqual({ total: 0, sponsors: [] });
  });

  it("同一個名字是同一個人、杯數加起來；最近請的在前，沒留名字或被藏的一筆一個人", async () => {
    vi.useFakeTimers();
    const ids: string[] = [];
    for (const [name, cups] of [["Eno", 1], ["", 3], ["乙", 5], ["", 1], ["eno", 10]] as const) {
      vi.advanceTimersByTime(1000);
      const { id, amount } = await createOrder(cups, name);
      await settleOrder(id, amount);
      ids.push(id);
    }
    vi.useRealTimers();
    const wall = [...db.hash.values()][0];
    wall.set(ids[2], { ...(wall.get(ids[2]) as object), hidden: true });
    expect(await listSponsors()).toEqual({
      total: 4,
      sponsors: [
        { ids: [ids[4], ids[0]], name: "eno", cups: 11 },
        { ids: [ids[3]], name: "", cups: 1 },
        { ids: [ids[2]], name: "", cups: 5 },
        { ids: [ids[1]], name: "", cups: 3 },
      ],
    });
    const few = await listSponsors(2);
    expect([few.total, few.sponsors.length]).toEqual([4, 2]);
  });
});
