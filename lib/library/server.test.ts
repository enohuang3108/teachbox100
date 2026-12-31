import { PGlite } from "@electric-sql/pglite";
import { randomBytes } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { isSyncRequest, LIMITS, MAX_ACCOUNT_BYTES, type Change } from "./items";
import { syncLibrary } from "./server";

vi.mock("server-only", () => ({}));
const pg = new PGlite();
let queries = 0;
vi.mock("@/lib/db", () => ({ transaction: (run: (query: unknown) => unknown) => pg.transaction((tx) => run((sql: string, params?: unknown[]) => (queries++, tx.query(sql, params))) as Promise<unknown>) }));

const T = 1_700_000_000_000;
const roster = (id: string, names: string[], at = T): Change => ({ kind: "roster", id, updatedAt: at, data: { id, title: id, names, updatedAt: at } });
const bank = (id: string, at = T): Change => ({ kind: "bank", id, updatedAt: at, data: { id, title: id, questions: [{ id: "q", type: "boolean", text: "題目", answer: "是" }], off: [], updatedAt: at } });
const lesson = (id: string, at = T): Change => ({ kind: "lesson", id, updatedAt: at, data: { v: 1, id, title: id, unit: "wheel", setup: "setup=王小明", bank: { id: "b1", title: "自然" }, updatedAt: at } });
const gone = (id: string, at: number): Change => ({ kind: "roster", id, updatedAt: at, data: null });

beforeAll(async () => {
  // 跟 scripts/db-migrate.mjs 一樣依檔名順序全部套用
  for (const name of (await readdir("db/migrations")).filter((f) => f.endsWith(".sql")).sort()) await pg.exec(await readFile(`db/migrations/${name}`, "utf8"));
});
beforeEach(async () => {
  vi.stubEnv("DATA_KEY", randomBytes(32).toString("base64"));
  await pg.exec(`delete from "user"; insert into "user" (id, name, email, "emailVerified") values ('u1', '甲', 'a@x', true), ('u2', '乙', 'b@x', true)`);
});

describe("同步題庫、名單與課程", () => {
  it("一台存、另一台拿得到；資料庫裡看不到姓名；別人的帳號看不到", async () => {
    const first = await syncLibrary("u1", { cursor: 0, changes: [roster("三年二班", ["王小明"]), bank("自然")] });
    expect(first).toMatchObject({ items: [], more: false, rejected: [] });
    const other = await syncLibrary("u1", { cursor: 0, changes: [] });
    expect(other.items).toEqual([roster("三年二班", ["王小明"]), bank("自然")]);
    expect((await syncLibrary("u1", { cursor: other.cursor, changes: [] })).items).toEqual([]);
    expect((await syncLibrary("u2", { cursor: 0, changes: [] })).items).toEqual([]);
    const { rows } = await pg.query<{ payload: Uint8Array }>("select payload from library");
    expect(rows.some((row) => Buffer.from(row.payload).includes("王小明"))).toBe(false);
  });

  it("新裝置第一次同步：教材再多，查資料庫的次數都一樣，順序照存進去的先後", async () => {
    const all = Array.from({ length: LIMITS.bank }, (_, i) => bank(`b${i}`));
    await syncLibrary("u1", { cursor: 0, changes: [all[0]] });
    queries = 0;
    expect((await syncLibrary("u1", { cursor: 0, changes: [] })).items).toEqual([all[0]]);
    const one = queries;
    await syncLibrary("u1", { cursor: 0, changes: all });
    queries = 0;
    expect((await syncLibrary("u1", { cursor: 0, changes: [] })).items).toEqual(all);
    expect(queries).toBe(one);
  });

  it("兩台都改過留比較新的，舊的那台會拿到新的，就算它看過了", async () => {
    await syncLibrary("u1", { cursor: 0, changes: [roster("a", ["新"], T + 10)] });
    const { cursor } = await syncLibrary("u1", { cursor: 0, changes: [] });
    const late = await syncLibrary("u1", { cursor, changes: [roster("a", ["舊"], T + 5)] });
    expect(late.items).toEqual([roster("a", ["新"], T + 10)]);
    expect(late.cursor).toBe(cursor);
  });

  it("刪除會傳到別台；刪除之後又改過的會回來", async () => {
    const { cursor } = await syncLibrary("u1", { cursor: 0, changes: [roster("a", ["甲"])] });
    await syncLibrary("u1", { cursor, changes: [gone("a", T + 1)] });
    expect((await syncLibrary("u1", { cursor, changes: [] })).items).toEqual([gone("a", T + 1)]);
    expect((await syncLibrary("u1", { cursor, changes: [roster("a", ["甲"], T)] })).items).toEqual([gone("a", T + 1)]);
    await syncLibrary("u1", { cursor, changes: [roster("a", ["甲"], T + 2)] });
    expect((await syncLibrary("u1", { cursor, changes: [] })).items).toEqual([roster("a", ["甲"], T + 2)]);
  });

  it("同一份再送一次不會重寫", async () => {
    await syncLibrary("u1", { cursor: 0, changes: [bank("a")] });
    const rev = async () => (await pg.query<{ rev: number }>("select rev from library")).rows[0].rev;
    const before = await rev();
    await syncLibrary("u1", { cursor: 0, changes: [bank("a")] });
    expect(await rev()).toBe(before);
  });

  it("超過份數的不收並說是哪幾份；同一包裡先刪再加收得下", async () => {
    const full = Array.from({ length: LIMITS.roster }, (_, i) => roster(`r${i}`, ["甲"]));
    const { cursor, rejected } = await syncLibrary("u1", { cursor: 0, changes: [...full, roster("多的", ["甲"])] });
    expect(rejected).toEqual(["roster:多的"]);
    expect((await syncLibrary("u1", { cursor, changes: [roster("多的", ["甲"]), gone("r0", T + 1)] })).rejected).toEqual([]);
    expect((await syncLibrary("u1", { cursor, changes: [roster("r1", ["乙"], T + 1), bank("題庫")] })).rejected).toEqual([]);
  });

  it("課程同一套規則：另一台拿得到、資料庫裡看不到內容、自己算 50 堂、刪除會傳到別台", async () => {
    const full = Array.from({ length: LIMITS.lesson }, (_, i) => lesson(`g${i}`));
    const { cursor, rejected } = await syncLibrary("u1", { cursor: 0, changes: [...full, lesson("多的"), bank("題庫")] });
    expect(rejected).toEqual(["lesson:多的"]);
    expect((await syncLibrary("u1", { cursor: 0, changes: [] })).items).toHaveLength(51);
    const { rows } = await pg.query<{ payload: Uint8Array }>("select payload from library where kind = 'lesson'");
    expect(rows).toHaveLength(50);
    expect(rows.some((row) => Buffer.from(row.payload).includes("王小明"))).toBe(false);
    const removed: Change = { kind: "lesson", id: "g0", updatedAt: T + 1, data: null };
    await syncLibrary("u1", { cursor, changes: [removed] });
    expect((await syncLibrary("u1", { cursor, changes: [] })).items).toEqual([removed]);
  });

  it("一個帳號的總量有上限；變小的照收，騰出空間後又收得下", async () => {
    // 直接放一列快滿的，不真的加密 20 MB；cursor 給很大，才不會去讀它
    await pg.query("insert into library (user_id, kind, id, payload, updated_at) values ('u1', 'lesson', 'g0', decode(repeat('00', $1), 'hex'), $2)", [MAX_ACCOUNT_BYTES - 100, T]);
    const send = async (change: Change) => (await syncLibrary("u1", { cursor: 1e12, changes: [change] })).rejected;
    expect(await send(lesson("g1"))).toEqual(["lesson:g1"]);
    expect(await send(lesson("g0", T + 1))).toEqual([]);
    expect(await send(lesson("g1"))).toEqual([]);
  });

  it("時鐘快很多的裝置不會永遠贏", async () => {
    await syncLibrary("u1", { cursor: 0, changes: [roster("a", ["未來"], Date.now() + 1e12)] });
    const soon = Date.now() + 10 * 60_000;
    await syncLibrary("u1", { cursor: 0, changes: [roster("a", ["現在"], soon)] });
    expect((await syncLibrary("u1", { cursor: 0, changes: [] })).items[0].data).toMatchObject({ names: ["現在"] });
  });

  it("東西多的時候分次給，全部拿得到", async () => {
    const big = (id: string): Change => {
      const b = bank(id);
      (b.data as { questions: { text: string }[] }).questions[0].text = "字".repeat(80_000);
      return b;
    };
    await syncLibrary("u1", { cursor: 0, changes: Array.from({ length: 12 }, (_, i) => big(`b${i}`)) });
    const seen: string[] = [];
    let cursor = 0;
    let rounds = 0;
    for (let more = true; more; rounds++) {
      const page = await syncLibrary("u1", { cursor, changes: [] });
      seen.push(...page.items.map((i) => i.id));
      ({ cursor, more } = page);
    }
    expect(rounds).toBeGreaterThan(1);
    expect(new Set(seen).size).toBe(12);
    expect(seen).toHaveLength(12);
  });

  it("刪除帳號時教材一起刪掉", async () => {
    await syncLibrary("u1", { cursor: 0, changes: [bank("a")] });
    await pg.query(`delete from "user" where id = 'u1'`);
    expect((await pg.query("select 1 from library")).rows).toHaveLength(0);
  });
});

it("格式不對的整包不收", () => {
  const ok = { userId: "u1", cursor: 0, changes: [bank("a"), roster("b", ["甲"]), lesson("d"), gone("c", T)] };
  expect(isSyncRequest(ok)).toBe(true);
  expect(isSyncRequest({ userId: null, cursor: 0, changes: [] })).toBe(true);
  const badLesson = (patch: object) => ({ userId: "u1", cursor: 0, changes: [{ ...lesson("a"), data: { ...lesson("a").data, ...patch } }] });
  const bad = [
    badLesson({ v: 2 }), badLesson({ title: " " }), badLesson({ title: "長".repeat(31) }), badLesson({ unit: 1 }), badLesson({ setup: "<script>" }), badLesson({ bank: undefined }), badLesson({ bank: { id: "b1" } }),
    { userId: "u1", cursor: 0, changes: [{ ...bank("a"), kind: "toString" }] },
    null, {}, { cursor: 0, changes: [] }, { userId: null, cursor: 0, changes: [bank("a")] }, { userId: "u1", cursor: 0, changes: [bank("a"), bank("a", T + 1)] }, { userId: "u1", cursor: -1, changes: [] }, { userId: "u1", cursor: 0, changes: [{ ...bank("a"), kind: "user" }] },
    { userId: "u1", cursor: 0, changes: [{ ...bank("a"), id: "別的" }] }, { userId: "u1", cursor: 0, changes: [{ ...bank("a"), updatedAt: T + 1 }] },
    { userId: "u1", cursor: 0, changes: [roster("b", [])] }, { userId: "u1", cursor: 0, changes: [roster("b", Array(61).fill("甲"))] },
    { userId: "u1", cursor: 0, changes: [{ ...bank("a"), kind: "roster" }] },
  ];
  for (const value of bad) expect(isSyncRequest(value)).toBe(false);
});

it("時鐘快一天的裝置存的，別台拿到的時間跟雲端一樣，才不會又整份送回來", async () => {
  await syncLibrary("u1", { cursor: 0, changes: [roster("a", ["甲"], Date.now() + 86_400_000)] });
  const [got] = (await syncLibrary("u1", { cursor: 0, changes: [] })).items;
  expect((got.data as { updatedAt: number }).updatedAt).toBe(got.updatedAt);
});
