import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createOrder, failOrder, findOrder, hasFailed, listSponsors, settleOrder } from "./sponsor-store";

const pg = new PGlite();
const neon = vi.hoisted(() => ({ down: false }));
// 記憶體版的 Redis，只做用到的幾個指令
const db = vi.hoisted(() => {
  process.env.KV_REST_API_URL = "https://redis.test"; // 模組一載入就會讀
  return { kv: new Map<string, unknown>(), hash: new Map<string, Map<string, unknown>>() };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: () => ({ query: async (sql: string, params?: unknown[]) => { if (neon.down) throw new Error("down"); return pg.query(sql, params); } }),
}));
vi.mock("@upstash/redis", () => ({
  Redis: class {
    set = async (k: string, v: unknown) => void db.kv.set(k, structuredClone(v));
    get = async (k: string) => db.kv.get(k) ?? null;
    hgetall = async (k: string) => (db.hash.has(k) ? Object.fromEntries(db.hash.get(k)!) : null);
    hsetnx = async (k: string, f: string, v: unknown) => {
      const h = db.hash.get(k) ?? new Map();
      db.hash.set(k, h);
      if (!h.has(f)) h.set(f, v);
    };
    expire = async () => 1;
  },
}));

beforeAll(async () => void (await pg.exec(await readFile("db/migrations/0011_sponsors.sql", "utf8"))));
beforeEach(async () => {
  vi.stubEnv("DATABASE_URL", "postgres://test");
  vi.spyOn(console, "error").mockImplementation(() => {});
  neon.down = false;
  db.kv.clear();
  db.hash.clear();
  await pg.exec("delete from sponsors");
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

  it("銀行後來說沒付成功的記得住；不影響之後又付成功", async () => {
    const { id, amount } = await createOrder(1, "小明老師");
    expect(await hasFailed(id)).toBe(false);
    await failOrder(id);
    expect(await hasFailed(id)).toBe(true);
    expect(await settleOrder(id, amount)).toBe("ok");
    expect((await findOrder(id))?.paid).toBe(true);
    await failOrder("0".repeat(24)); // 沒有這筆訂單的不記
    expect(await hasFailed("0".repeat(24))).toBe(false);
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
    vi.useFakeTimers({ toFake: ["Date"] });
    const ids: string[] = [];
    for (const [name, cups] of [["Eno", 1], ["", 3], ["乙", 5], ["", 1], ["eno", 10]] as const) {
      vi.advanceTimersByTime(1000);
      const { id, amount } = await createOrder(cups, name);
      await settleOrder(id, amount);
      ids.push(id);
    }
    vi.useRealTimers();
    await pg.query("update sponsors set hidden = true where order_id = $1", [ids[2]]);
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

  it("付款時 Neon 連不上：照樣算付款成功，連上後名字自己補回來", async () => {
    const { id, amount } = await createOrder(3, "小明老師");
    neon.down = true;
    expect(await settleOrder(id, amount)).toBe("ok");
    expect((await findOrder(id))?.paid).toBe(true);
    await expect(listSponsors()).rejects.toThrow("down");
    neon.down = false;
    const wall = { total: 1, sponsors: [{ ids: [id], name: "小明老師", cups: 3 }] };
    expect(await listSponsors()).toEqual(wall);
    expect(await listSponsors()).toEqual(wall);
  });

  it("以前記在 Redis 的搬過來，時間與藏起來的照舊；之後改藏不藏，不會被舊的蓋回去", async () => {
    const at = Date.now() - 86_400_000;
    db.hash.set("sponsor:development:wall", new Map<string, unknown>([["a", { name: "甲", cups: 1, at }], ["b", { name: "乙", cups: 5, at: at + 1, hidden: true }]]));
    expect((await listSponsors()).sponsors).toEqual([{ ids: ["b"], name: "", cups: 5 }, { ids: ["a"], name: "甲", cups: 1 }]);
    expect((await pg.query<{ paid_at: Date }>("select paid_at from sponsors where order_id = 'a'")).rows[0].paid_at.getTime()).toBe(at);
    await pg.exec("update sponsors set hidden = not hidden");
    expect((await listSponsors()).sponsors).toEqual([{ ids: ["b"], name: "乙", cups: 5 }, { ids: ["a"], name: "", cups: 1 }]);
  });

  it("別的環境的看不到；測試的留 30 天，正式站的不刪", async () => {
    await pg.exec(`insert into sponsors values ('live', 'production', '真的', 1, now() - interval '1 year'), ('old', 'development', '舊測試', 1, now() - interval '31 days')`);
    const { id, amount } = await createOrder(1, "新測試");
    await settleOrder(id, amount);
    expect((await listSponsors()).sponsors.map((s) => s.name)).toEqual(["新測試"]);
    expect((await pg.query("select order_id from sponsors where order_id in ('live', 'old')")).rows).toEqual([{ order_id: "live" }]);
  });

  it("沒設資料庫時名單是空的，頁面照常打開", async () => {
    vi.stubEnv("DATABASE_URL", "");
    expect(await listSponsors()).toEqual({ total: 0, sponsors: [] });
  });
});
