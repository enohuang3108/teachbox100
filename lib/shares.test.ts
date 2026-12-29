import { PGlite } from "@electric-sql/pglite";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createShare, findShare, readShare } from "./shares";

vi.mock("server-only", () => ({}));

const pg = new PGlite();
const run = (sql: string, params?: unknown[]) => pg.query(sql, params);
const query = vi.fn(run);
vi.mock("@/lib/db", () => ({ db: () => ({ query }) }));

const peekShortLink = vi.fn();
const changedAt = vi.fn(async (marks: string[]) => marks.map(() => 0));
vi.mock("@/lib/short-link", () => ({ peekShortLink: (id: string) => peekShortLink(id), changedAt: (marks: string[]) => changedAt(marks), noteChanged: vi.fn() }));

// 照 Next 的規則：成功的結果留著，丟錯的不留，revalidateTag 清掉
const cache = new Map<string, unknown>();
vi.mock("next/cache", () => ({
  unstable_cache: (run: () => Promise<unknown>, _keys: string[], { tags }: { tags: string[] }) => async () => {
    if (!cache.has(tags[0])) cache.set(tags[0], JSON.parse(JSON.stringify(await run())));
    return cache.get(tags[0]);
  },
  revalidateTag: (tag: string) => cache.delete(tag),
}));

const DAY = 86_400_000;
const daysLeft = (ms: number) => Math.round((ms - Date.now()) / DAY);

beforeAll(async () => {
  await pg.exec(await readFile("db/migrations/0001_shares.sql", "utf8"));
});
beforeEach(async () => {
  vi.stubEnv("DATA_KEY", randomBytes(32).toString("base64"));
  vi.stubEnv("VERCEL_ENV", "production");
  await pg.exec("delete from shares");
  cache.clear();
  query.mockReset().mockImplementation(run);
  peekShortLink.mockReset().mockResolvedValue(null);
});

describe("分享連結", () => {
  it("存進去再讀出來一樣，留一年；資料庫裡看不到內容", async () => {
    const { id, expiresAt } = await createShare("wheel", "setup=AAA");
    expect(id).toMatch(/^[A-Za-z0-9]{8}$/);
    expect(daysLeft(expiresAt)).toBe(365);
    expect(await readShare(id)).toEqual({ unit: "wheel", hash: "setup=AAA", expiresAt });
    const { rows } = await pg.query<{ payload: Uint8Array }>("select payload from shares");
    expect(Buffer.from(rows[0].payload).includes("setup=AAA")).toBe(false);
  });

  it("正式站以外只留 30 天", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(daysLeft((await createShare("wheel", "setup=AAA")).expiresAt)).toBe(30);
  });

  it("同一份設定同一個連結，內容或單元不同就不同", async () => {
    const { id } = await createShare("wheel", "setup=AAA");
    expect((await createShare("wheel", "setup=AAA")).id).toBe(id);
    expect((await createShare("wheel", "setup=BBB")).id).not.toBe(id);
    expect((await createShare("gacha", "setup=AAA")).id).not.toBe(id);
  });

  it("再分享一次期限重新算，讀過的舊期限不會留著", async () => {
    const { id } = await createShare("wheel", "setup=AAA");
    await pg.query("update shares set expires_at = now() + interval '3 days'");
    cache.clear();
    expect(daysLeft((await readShare(id))!.expiresAt!)).toBe(3);
    await createShare("wheel", "setup=AAA");
    expect(daysLeft((await readShare(id))!.expiresAt!)).toBe(365);
  });

  it("一天內分享過的同一份找得到，不用再寫；期限變舊就要重寫", async () => {
    expect(await findShare("wheel", "setup=AAA")).toBeNull();
    const first = await createShare("wheel", "setup=AAA");
    expect(await findShare("wheel", "setup=AAA")).toEqual(first);
    expect(await findShare("gacha", "setup=AAA")).toBeNull();
    await pg.query("update shares set expires_at = now() + interval '300 days'");
    expect(await findShare("wheel", "setup=AAA")).toBeNull();
  });

  it("代碼被別份內容佔走時換一個，不覆蓋對方", async () => {
    const { id } = await createShare("wheel", "setup=AAA");
    await pg.query("update shares set digest = $1", [randomBytes(32)]);
    const again = await createShare("wheel", "setup=AAA");
    expect(again.id).not.toBe(id);
    expect((await readShare(id))?.hash).toBe("setup=AAA");
  });

  it("過期的讀不到，連快取裡的也是；下次有人分享時清掉", async () => {
    const { id } = await createShare("wheel", "setup=AAA");
    await pg.query("update shares set expires_at = now() - interval '1 second'");
    cache.clear();
    expect(await readShare(id)).toBeNull();
    expect(await readShare(id)).toBeNull();
    vi.spyOn(Math, "random").mockReturnValue(0);
    await createShare("wheel", "setup=BBB");
    vi.restoreAllMocks();
    expect((await pg.query("select 1 from shares")).rows).toHaveLength(1);
  });

  it("讀過一次就不再連資料庫；找不到的不會記住", async () => {
    const { id } = await createShare("wheel", "setup=AAA");
    query.mockClear();
    await readShare(id);
    await readShare(id);
    expect(query).toHaveBeenCalledTimes(1);
    expect(await readShare("ABCDEFGH")).toBeNull();
    expect(cache.has("share:ABCDEFGH")).toBe(false);
  });
});

describe("2026-12 以前的短連結", () => {
  const old = { unit: "monopoly", hash: "setup=OLD", expiresAt: 1 };

  it("新的找不到就讀 Redis 那份，資料庫連不上時也打得開", async () => {
    peekShortLink.mockResolvedValue(old);
    expect(await readShare("ABCDEFGH")).toEqual(old);
    query.mockRejectedValueOnce(new Error("down"));
    expect(await readShare("ABCDEFGH")).toEqual(old);
  });

  it("資料庫連不上又不是舊連結：丟錯，不說成找不到", async () => {
    query.mockRejectedValueOnce(new Error("down"));
    await expect(readShare("ABCDEFGH")).rejects.toThrow("down");
  });
});
