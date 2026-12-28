import { PGlite } from "@electric-sql/pglite";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { isBankCode, type SharedBank } from "./bank-code";
import { isSyncRequest, type Change } from "./items";
import { syncLibrary } from "./server";
import { banksChanged, deleteUser, followBanks, joinedId, readBank, readSharing, setAuthor, setOpen } from "./sharing";

vi.mock("server-only", () => ({}));
const pg = new PGlite();
const query = vi.fn((sql: string, params?: unknown[]) => pg.query(sql, params));
vi.mock("@/lib/db", () => ({
  db: () => ({ query }),
  transaction: (run: (query: unknown) => unknown) => pg.transaction((tx) => run((sql: string, params?: unknown[]) => tx.query(sql, params)) as Promise<unknown>),
}));
// 照 Next 的規則：null 也存；revalidateTag 清掉
const cache = new Map<string, unknown>();
vi.mock("next/cache", () => ({
  unstable_cache: (run: () => Promise<unknown>, _keys: string[], { tags }: { tags: string[] }) => async () => {
    if (!cache.has(tags[0])) cache.set(tags[0], JSON.parse(JSON.stringify(await run())));
    return cache.get(tags[0]);
  },
  revalidateTag: (tag: string) => cache.delete(tag),
}));

const T = 1_700_000_000_000;
const q = (id: string) => ({ id, type: "boolean" as const, text: `題目${id}`, answer: "是" });
const bank = (id: string, at = T, more: object = {}): Change => ({ kind: "bank", id, updatedAt: at, data: { id, title: id, questions: [q("1"), q("2")], off: [], updatedAt: at, ...more } });
/** 跟 /api/library 一樣的順序 */
const save = async (user: string, ...changes: Change[]) => {
  await syncLibrary(user, { cursor: 0, changes });
  await banksChanged(user, changes);
  return readSharing(user);
};
const follow = async ({ id, code, version }: SharedBank) => (await followBanks([{ id, code, version }])).banks[0];

beforeAll(async () => {
  // 0003 由別的分支加，這裡不能依賴它
  for (const name of ["0002_accounts", "0004_bank_codes"]) await pg.exec(await readFile(`db/migrations/${name}.sql`, "utf8"));
});
beforeEach(async () => {
  vi.stubEnv("DATA_KEY", randomBytes(32).toString("base64"));
  cache.clear();
  await pg.exec(`delete from "user"; insert into "user" (id, name, email, "emailVerified") values ('u1', '王大明', 'a@x', true), ('u2', '乙', 'b@x', true)`);
});

describe("題庫代碼", () => {
  it("存進帳號就有代碼、預設分享中，再同步還是同一個；名單與加入的題庫沒有", async () => {
    const roster: Change = { kind: "roster", id: "r", updatedAt: T, data: { id: "r", title: "班", names: ["甲"], updatedAt: T } };
    const joined = bank("from-abc", T, { from: { code: "K7M3QP", author: "乙", version: 1 } });
    const first = await save("u1", bank("自然"), bank("數學"), roster, joined);
    expect(Object.keys(first.banks).sort()).toEqual(["數學", "自然"].sort());
    expect(first.banks["自然"].open).toBe(true);
    expect(isBankCode(first.banks["自然"].code)).toBe(true);
    expect(first.banks["自然"].code).not.toBe(first.banks["數學"].code);
    expect(await save("u1", bank("自然", T + 1))).toEqual(first);
  });

  it("拿代碼讀得到題目與中性的稱呼，看不到 Google 的名字與信箱；作者停用的題目不給", async () => {
    const { banks } = await save("u1", bank("自然", T, { off: ["2"] }));
    const got = await readBank(banks["自然"].code);
    expect(got).toMatchObject({ title: "自然", author: "一位老師", questions: [q("1")] });
    expect(JSON.stringify(got)).not.toMatch(/王大明|a@x|u1/);
    await setAuthor("u1", "阿明老師");
    expect((await readBank(banks["自然"].code))?.author).toBe("阿明老師");
    await setAuthor("u1", "");
    expect((await readBank(banks["自然"].code))?.author).toBe("一位老師");
  });

  it("作者改了，加入的人拿到新的；沒改就不重送，也不再查資料庫", async () => {
    const { banks } = await save("u1", bank("自然"));
    const mine = (await readBank(banks["自然"].code))!;
    query.mockClear();
    expect(await follow(mine)).toEqual({ id: mine.id, state: "same", author: "一位老師" });
    expect(query).not.toHaveBeenCalled();
    await save("u1", bank("自然", T + 1, { title: "自然二" }));
    expect(await follow(mine)).toMatchObject({ state: "new", bank: { id: mine.id, title: "自然二" } });
  });

  it("關掉就讀不到、加入的人知道停了；再打開是同一個代碼；別人關不掉", async () => {
    const { banks } = await save("u1", bank("自然"));
    const mine = (await readBank(banks["自然"].code))!;
    expect(await setOpen("u2", "自然", false)).toBe(false);
    expect(await setOpen("u1", "自然", false)).toBe(true);
    expect(await readBank(mine.code)).toBeNull();
    expect(await follow(mine)).toEqual({ id: mine.id, state: "closed" });
    await setOpen("u1", "自然", true);
    expect((await readSharing("u1")).banks["自然"]).toEqual({ code: mine.code, open: true });
    expect(await readBank(mine.code)).toEqual(mine);
  });

  it("刪掉題庫就讀不到，復原後還是同一個代碼", async () => {
    const { banks } = await save("u1", bank("自然"));
    const { code } = banks["自然"];
    await readBank(code);
    expect((await save("u1", { kind: "bank", id: "自然", updatedAt: T + 1, data: null })).banks).toEqual({});
    expect(await readBank(code)).toBeNull();
    expect((await save("u1", bank("自然", T + 2))).banks["自然"].code).toBe(code);
    expect(await readBank(code)).not.toBeNull();
  });

  it("刪除帳號後代碼馬上失效，名字一起刪掉", async () => {
    const { banks } = await save("u1", bank("自然"));
    await setAuthor("u1", "阿明老師");
    await readBank(banks["自然"].code);
    await deleteUser("u1");
    expect(await readBank(banks["自然"].code)).toBeNull();
    expect((await pg.query("select 1 from bank_shares union all select 1 from authors")).rows).toHaveLength(0);
  });

  it("問有沒有新的時要帶對的 id：不能拿來猜代碼", async () => {
    const { banks } = await save("u1", bank("自然"));
    const { code } = banks["自然"];
    expect(await followBanks([{ id: "from-0", code, version: 0 }])).toEqual({ banks: [], next: 1 });
    expect(joinedId(code)).not.toContain(code);
  });

  it("一次放不完就分次給，每一份都拿得到", async () => {
    const big = Array.from({ length: 4 }, (_, i) => bank(`b${i}`, T, { questions: [{ ...q("1"), text: "字".repeat(200_000) }] }));
    const { banks } = await save("u1", ...big);
    const asked = Object.values(banks).map(({ code }) => ({ id: joinedId(code), code, version: 0 }));
    const seen: string[] = [];
    let rounds = 0;
    for (let at = 0; at < asked.length; rounds++) {
      const page = await followBanks(asked.slice(at));
      seen.push(...page.banks.map((b) => b.id));
      at += page.next;
    }
    expect(rounds).toBeGreaterThan(1);
    expect(seen).toEqual(asked.map((a) => a.id));
  });
});

it("同步時收得下加入的題庫；來源寫壞的不收", () => {
  const from = { code: "K7M3QP", author: "乙", version: 1 };
  const request = (change: Change) => ({ userId: "u1", cursor: 0, changes: [change] });
  expect(isSyncRequest(request(bank("from-a", T, { from })))).toBe(true);
  expect(isSyncRequest(request(bank("from-a", T, { from: { ...from, closed: true } })))).toBe(true);
  for (const bad of [bank("自己的", T, { from }), bank("from-a", T, { from: { ...from, code: "00OO11" } }), bank("from-a", T, { from: { ...from, author: "字".repeat(41) } }), bank("from-a", T, { from: "x" })])
    expect(isSyncRequest(request(bad))).toBe(false);
});
