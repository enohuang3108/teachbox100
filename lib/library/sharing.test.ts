import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { isBankCode, levelOf, type SharedBank } from "./bank-code";
import { later, redis } from "./cache-mock";
import { NotCached } from "./cached";
import { isSyncRequest, type Change } from "./items";
import { joinedId } from "./joined-id";
import { deleteUser, followBanks, readBank, readSharing, setAuthor, setLevel, syncPrefs } from "./sharing";
import { readFile } from "node:fs/promises";
import { unseal } from "@/lib/crypt";
import { versions } from "./review.mjs";
import { admin, auto, bank, gone, hashOf, migrate, pg, q, query, reset, roster, sync, T } from "./test-db";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => import("./test-db"));
vi.mock("@/lib/short-link", () => import("./cache-mock"));
vi.mock("next/cache", () => import("./cache-mock"));

const follow = async ({ id, code, version }: SharedBank) => (await followBanks([{ id, code, version }])).banks[0];
const read = async (code: string) => {
  const got = await readBank(code);
  if (typeof got === "string") throw new Error(got);
  return got;
};
const state = async (user = "u1") => Object.fromEntries(Object.entries((await readSharing(user)).banks).map(([id, b]) => [id, b.open || b.reason]));
/** u1 的一份，回代碼 */
const share = async (id = "自然", more = {}) => (await sync("u1", [bank(id, T, more)])).sharing.banks[id].code;
/** 別人加入之後手上那一份 */
const joined = (got: SharedBank, at = T): Change => ({ kind: "bank", id: got.id, updatedAt: at, data: { id: got.id, title: got.title, questions: got.questions, off: [], updatedAt: at, from: { code: got.code, author: got.author, version: got.version } } });

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  auto.publish = true;
});

describe("題庫代碼", () => {
  it("存進帳號就有代碼，再同步還是同一個；名單與加入的題庫沒有", async () => {
    const { sharing } = await sync("u1", [bank("自然"), bank("數學"), roster(["王小明"]), bank("from-abc", T, { from: { code: "K7M3QP", author: "乙", version: 1 } })]);
    expect(Object.keys(sharing.banks).sort()).toEqual(["數學", "自然"].sort());
    expect(isBankCode(sharing.banks["自然"].code)).toBe(true);
    expect(sharing.banks["自然"].code).not.toBe(sharing.banks["數學"].code);
    expect((await sync("u1", [bank("自然", T + 1)])).sharing).toEqual(sharing);
  });

  it("拿代碼讀得到題目與中性的稱呼，看不到 Google 的名字與信箱；作者停用的題目不給", async () => {
    const code = await share("自然", { questions: [1, 2, 3, 4, 5, 6].map((n) => q(String(n))), off: ["6"] });
    const got = await read(code);
    expect(got).toMatchObject({ title: "自然", author: "穿短褲的姚老師" });
    expect(got.questions).toHaveLength(5);
    expect(JSON.stringify(got)).not.toMatch(/王大明|1@x|u1/);
    await setAuthor("u1", "阿明老師");
    expect((await read(code)).author).toBe("阿明老師");
    await setAuthor("u1", "");
    expect((await read(code)).author).toBe("穿短褲的姚老師");
  });

  it("作者改了，加入的人拿到新的；沒改就不重送，也不再查資料庫", async () => {
    const mine = await read(await share());
    later(61_000); // 剛變動的一分鐘內每次都查
    await read(mine.code);
    await read(mine.code);
    query.mockClear();
    expect(await follow(mine)).toEqual({ id: mine.id, state: "same", author: "穿短褲的姚老師" });
    expect(query).not.toHaveBeenCalled();
    await sync("u1", [bank("自然", T + 1, { title: "自然二" })]);
    expect(await follow(mine)).toMatchObject({ state: "new", bank: { id: mine.id, title: "自然二" } });
  });

  it("改成只有自己就讀不到、加入的人知道停了；再打開是同一個代碼；別人關不掉", async () => {
    const mine = await read(await share());
    expect(await setLevel("u2", "自然", "private")).toBe(false);
    expect(await setLevel("u1", "自然", "private")).toBe(true);
    expect(await readBank(mine.code)).toBe("closed");
    expect(await follow(mine)).toEqual({ id: mine.id, state: "closed" });
    await setLevel("u1", "自然", "public");
    expect(await read(mine.code)).toEqual(mine);
  });

  it("刪掉題庫就讀不到，復原後還是同一個代碼", async () => {
    const code = await share();
    await read(code);
    expect((await sync("u1", [gone("自然", T + 1)])).sharing.banks).toEqual({});
    expect(await readBank(code)).toBe("closed");
    expect((await sync("u1", [bank("自然", T + 2)])).sharing.banks["自然"].code).toBe(code);
    expect(await read(code)).toBeTruthy();
  });

  it("刪除帳號後代碼馬上失效，名字一起刪掉", async () => {
    const code = await share();
    await setAuthor("u1", "阿明老師");
    await read(code);
    await deleteUser("u1");
    expect(await readBank(code)).toBe("closed");
    expect((await pg.query("select 1 from bank_shares union all select 1 from authors where user_id = 'u1'")).rows).toHaveLength(0);
  });

  it("問有沒有新的時要帶對的 id：不能拿來猜代碼", async () => {
    const code = await share();
    expect(await followBanks([{ id: "from-0", code, version: 0 }])).toEqual({ banks: [], next: 1 });
    expect(joinedId(code)).not.toContain(code);
  });

  it("一次放不完就分次給，每一份都拿得到", async () => {
    const big = Array.from({ length: 4 }, (_, i) => bank(`b${i}`, T, { questions: Array.from({ length: 5 }, (_, n) => ({ ...q(`${i}${n}`), text: `${i}${n}${"字".repeat(40_000)}` })) }));
    const { sharing } = await sync("u1", big);
    const asked = Object.values(sharing.banks).map(({ code }) => ({ id: joinedId(code), code, version: 0 }));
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

describe("給誰用", () => {
  const listed = async () => (await pg.query<{ bank_id: string }>("select bank_id from public_banks order by bank_id")).rows.map((r) => r.bank_id);

  it("新的題庫預設只有自己：代碼讀不到、清單沒有；題目寫了名單上的姓名也不擋老師公開", async () => {
    auto.publish = false;
    const { sharing } = await sync("u1", [roster(["王小明"]), bank("自然", T, { title: "王小明的題庫" })]);
    expect(sharing.banks.自然).toMatchObject({ open: false, reason: "private" });
    expect(await readBank(sharing.banks.自然.code)).toBe("closed");
    expect(await listed()).toEqual([]);
    await setLevel("u1", "自然", "public");
    expect(levelOf((await readSharing("u1")).banks.自然)).toBe("public");
    expect(await listed()).toEqual(["自然"]);
  });

  it("有連結的人：代碼能用、跟著更新，公開的清單沒有它；換成公開或只有自己馬上變", async () => {
    auto.publish = false;
    const { code } = (await sync("u1", [bank("自然")])).sharing.banks.自然;
    await setLevel("u1", "自然", "link");
    expect(levelOf((await readSharing("u1")).banks.自然)).toBe("link");
    const got = await read(code);
    expect(await listed()).toEqual([]);
    await sync("u1", [bank("自然", T + 1, { title: "自然二" })]);
    expect(await follow(got)).toMatchObject({ state: "new", bank: { title: "自然二" } });
    expect(await listed()).toEqual([]);
    await setLevel("u1", "自然", "public");
    expect(await listed()).toEqual(["自然"]);
    await setLevel("u1", "自然", "link");
    expect(await listed()).toEqual([]);
    expect(await read(code)).toMatchObject({ title: "自然二" });
    await setLevel("u1", "自然", "private");
    expect(await readBank(code)).toBe("closed");
  });

  it("不到 5 題不能公開，但可以給有連結的人；公開中刪到不滿 5 題收回，補回來也不會悄悄公開", async () => {
    auto.publish = false;
    const questions = [1, 2, 3, 4, 5].map((n) => q(String(n)));
    await sync("u1", [bank("自然", T, { questions: questions.slice(0, 2) })]);
    await setLevel("u1", "自然", "public");
    expect(await state()).toEqual({ 自然: "small" });
    await setLevel("u1", "自然", "link");
    expect(await state()).toEqual({ 自然: true });
    await sync("u1", [bank("自然", T + 1, { questions })]);
    await setLevel("u1", "自然", "public");
    await sync("u1", [bank("自然", T + 2, { questions: questions.slice(0, 4) })]);
    expect(await state()).toEqual({ 自然: "small" });
    await sync("u1", [bank("自然", T + 3, { questions })]);
    expect(await state()).toEqual({ 自然: "private" });
  });

  it("升級之前跟著預設公開的，升級後還是公開；沒公開的、按過共享但因為姓名被擋下的，都不會自己公開", async () => {
    await sync("u1", [bank("a"), bank("b"), bank("c"), bank("d")]);
    await setLevel("u1", "b", "private");
    // c：老師按過共享，但題目有學生姓名，伺服器沒有放
    await pg.exec("update bank_shares set choice = null; update bank_shares set choice = 'share', open = false, reason = 'names' where bank_id = 'c'; update bank_shares set open = false, reason = 'hidden' where bank_id = 'd'; delete from public_banks where bank_id in ('c', 'd'); alter table bank_shares drop constraint bank_shares_choice_check; alter table bank_shares add constraint bank_shares_choice_check check (choice in ('share', 'private'))");
    await pg.exec(await readFile("db/migrations/0012_link_only_banks.sql", "utf8"));
    auto.publish = false;
    expect(await state()).toEqual({ a: true, b: "private", c: "names", d: "hidden" });
    // d：隱藏中、本來就沒要公開，管理者放行也不會公開
    expect((await pg.query("select bank_id from bank_shares where choice = 'share'")).rows).toEqual([{ bank_id: "a" }]);
    await sync("u1", [bank("a", T + 1), bank("b", T + 1), bank("c", T + 1), bank("d", T + 1)]);
    await setAuthor("u1", "阿明老師"); // 全部重新判斷
    expect(await state()).toEqual({ a: true, b: "private", c: "private", d: "private" });
  });

  it("上線前後舊版才寫進來的：因為學生姓名擋下的，改了內容也不公開，老師重新選才公開", async () => {
    auto.publish = false;
    await sync("u1", [bank("a")]);
    await pg.exec("update bank_shares set choice = 'share', open = false, reason = 'names'");
    await sync("u1", [bank("a", T + 1)]);
    await sync("u1", [bank("a", T + 2)]);
    expect(await state()).toEqual({ a: "private" });
    await pg.exec("update bank_shares set choice = 'share', open = false, reason = 'names'");
    await setLevel("u1", "a", "public");
    expect(await state()).toEqual({ a: true });
    // 被停用又放行過的走另一條路，也一樣要重新選
    const { code } = (await readSharing("u1")).banks.a;
    await admin("hide", code);
    await admin("restore", code);
    await pg.exec("update bank_shares set choice = 'share', open = false, reason = 'names'");
    await sync("u1", [bank("a", T + 3)]);
    await sync("u1", [bank("a", T + 4)]);
    expect(await state()).toEqual({ a: "private" });
  });

  it("隱藏中、但原本就因為姓名沒公開的：放行後不會公開", async () => {
    await sync("u1", [bank("a"), bank("b")]);
    await admin("hide", (await readSharing("u1")).banks.a.code);
    await admin("hide", (await readSharing("u1")).banks.b.code);
    await pg.exec("delete from public_banks where bank_id = 'a'");
    await pg.exec(await readFile("db/migrations/0013_hidden_unlisted_banks.sql", "utf8"));
    expect((await pg.query("select bank_id, choice from bank_shares order by bank_id")).rows).toEqual([{ bank_id: "a", choice: null }, { bank_id: "b", choice: "share" }]);
  });

  it("存只有自己的題庫、改名單，不讓公開題庫的清單重查；一次存 50 份也只來回幾趟", async () => {
    auto.publish = false;
    await sync("u1", [bank("a")]);
    let trips = 0;
    const many = Array.from({ length: 50 }, (_, i) => bank(`n${i}`));
    const { settleChanges } = await import("./sharing");
    const { syncLibrary } = await import("./server");
    await syncLibrary("u1", { cursor: 0, changes: [...many, roster(["王小明"])] }, async (run) => {
      const { settled } = await settleChanges(((sql: string, params?: unknown[]) => (trips++, run(sql, params))) as typeof run, "u1", many);
      expect(settled).toEqual({ codes: [], listed: false });
      return [];
    });
    expect(trips).toBeLessThan(12);
  });

  it("同一次同步裡改名單又刪題庫：刪掉的馬上找不到、代碼停用", async () => {
    await sync("u1", [bank("自然"), bank("數學")]);
    const code = (await readSharing("u1")).banks.自然.code;
    await sync("u1", [roster(["王小明"]), gone("自然", T + 1)]);
    expect(await listed()).toEqual(["數學"]);
    await expect(read(code)).rejects.toThrow("closed");
  });

  it("改成只有自己時清快取失敗，再按一次就真的讀不到", async () => {
    const code = await share();
    later(2 * 60_000); // 剛變動的那一分鐘不用快取
    await read(code);
    redis.failNext = true;
    await expect(setLevel("u1", "自然", "private")).rejects.toThrow("redis down");
    await setLevel("u1", "自然", "private");
    await expect(read(code)).rejects.toThrow();
  });
});

it("公開中刪到不滿 5 題時 Redis 剛好斷線：整筆退回，再同步一次就真的讀不到", async () => {
  const code = await share();
  later(2 * 60_000);
  await read(code);
  redis.failNext = true;
  const few = bank("自然", T + 1, { questions: [q("1")] });
  await expect(sync("u1", [few])).rejects.toThrow("redis down");
  expect(await state()).toEqual({ 自然: true });
  await sync("u1", [few]);
  expect(await readBank(code)).toBe("closed");
});

describe("改了先不給別人看", () => {
  const behind = async () => (await readSharing("u1")).banks.自然.behind;
  const copies = async () => (await pg.query<{ n: number }>("select count(published)::int as n from bank_shares")).rows[0].n;
  const title = async () => (await pg.query<{ title: string }>("select title from public_banks")).rows[0]?.title;

  it("別人用代碼拿到的、清單上的名稱都還是舊的，也不會以為有新版；按更新才換，多存的那份就刪掉", async () => {
    const got = await read(await share());
    expect([await behind(), await copies()]).toEqual([false, 0]);
    await sync("u1", [bank("自然", T + 1, { title: "改到一半", behind: true })]);
    expect([await behind(), await copies()]).toEqual([true, 1]);
    // 再改一次還是最早那一版
    await sync("u1", [bank("自然", T + 2, { title: "又改了", behind: true })]);
    expect(await read(got.code)).toEqual(got);
    expect(await follow(got)).toMatchObject({ state: "same" });
    expect(await title()).toBe("自然");
    // 作者自己別台裝置拿到的是新的
    expect((await sync("u1")).items.find((i) => i.id === "自然")?.data).toMatchObject({ title: "又改了" });
    await sync("u1", [bank("自然", T + 3, { title: "又改了" })]);
    expect([await behind(), await copies()]).toEqual([false, 0]);
    expect(await follow(got)).toMatchObject({ state: "new", bank: { title: "又改了" } });
    expect(await title()).toBe("又改了");
  });

  it("改成只有自己，多存的那份也刪，再打開給的是現在的；刪掉再復原還是舊的那一版", async () => {
    const code = await share();
    await sync("u1", [bank("自然", T + 1, { title: "新的", behind: true })]);
    await setLevel("u1", "自然", "private");
    expect(await copies()).toBe(0);
    await setLevel("u1", "自然", "link");
    expect(await read(code)).toMatchObject({ title: "新的" });
    await sync("u1", [bank("自然", T + 2, { title: "更新的", behind: true })]);
    expect(await read(code)).toMatchObject({ title: "新的" });
    await sync("u1", [gone("自然", T + 3)]);
    expect(await readBank(code)).toBe("closed");
    // 刪掉馬上按復原：別人看到的還是舊的，不會因為刪過一次就把沒公開的放出去
    await sync("u1", [bank("自然", T + 4, { title: "更新的", behind: true })]);
    expect(await read(code)).toMatchObject({ title: "新的" });
    expect(await behind()).toBe(true);
  });

  it("公開換成有連結的人，別人看到的還是舊的那一版；改作者名稱照樣換", async () => {
    const code = await share();
    await sync("u1", [bank("自然", T + 1, { title: "新的", behind: true })]);
    await setLevel("u1", "自然", "link");
    await setAuthor("u1", "阿明老師");
    expect(await read(code)).toMatchObject({ title: "自然", author: "阿明老師" });
    await setLevel("u1", "自然", "public");
    expect(await title()).toBe("自然");
  });

  it("改到不滿 5 題但先不更新：公開中的不受影響；只有自己的題庫不會多存", async () => {
    await share();
    await sync("u1", [bank("自然", T + 1, { questions: [q("1")], behind: true })]);
    expect(await state()).toEqual({ 自然: true });
    auto.publish = false;
    await sync("u1", [bank("私", T, {})]);
    await sync("u1", [bank("私", T + 1, { behind: true })]);
    expect(await copies()).toBe(1);
  });

  it("別台刪掉了，離線的這台還選先不要：題庫回得來，但草稿不會公開", async () => {
    const code = await share();
    auto.publish = false;
    await sync("u1", [gone("自然", T + 1)]);
    await sync("u1", [bank("自然", T + 2, { title: "草稿", behind: true })]);
    expect(await readBank(code)).toBe("closed");
    expect(await state()).toEqual({ 自然: "private" });
  });

  it("管理者已經停用、作者的畫面還沒更新就選先不要：送審的還是原本那一版，放行也不會放出草稿", async () => {
    const code = await share();
    const seen = await hashOf(code);
    await admin("hide", code);
    await sync("u1", [bank("自然", T + 1, { title: "草稿", behind: true })]);
    expect(await hashOf(code)).toBe(seen);
    await admin("restore", code);
    expect(await read(code)).toMatchObject({ title: "自然" });
  });

  it("只給有連結的人的，停用後放行馬上恢復", async () => {
    const code = await share();
    await setLevel("u1", "自然", "link");
    await admin("hide", code);
    expect(await readBank(code)).toBe("closed");
    await admin("restore", code);
    expect(await read(code)).toMatchObject({ title: "自然" });
  });

  it("沒改題庫的同步，不把別人看的舊版整份撈出來", async () => {
    await share();
    await sync("u1", [bank("自然", T + 1, { behind: true })]);
    const { settleChanges } = await import("./sharing");
    const got: unknown[] = [];
    await pg.transaction((tx) => settleChanges((async (sql: string, params?: unknown[]) => {
      const done = await tx.query(sql, params);
      got.push(...done.rows);
      return done;
    }) as never, "u1", []));
    expect(got.some((row) => Object.values(row as object).some((v) => v instanceof Uint8Array))).toBe(false);
  });

  it("管理者審的是別人看到的那一版：草稿不會出現，停用、放行都照那一版", async () => {
    const code = await share();
    const seen = await hashOf(code);
    await sync("u1", [bank("自然", T + 1, { title: "還沒公開的草稿", questions: [6, 7, 8, 9, 10].map((n) => q(`草稿${n}`)), behind: true })]);
    expect(await hashOf(code)).toBe(seen);
    await admin("hide", code);
    const [v] = (await versions(query)) as { payload: Uint8Array; user_id: string; bank_id: string }[];
    expect(unseal(Buffer.from(v.payload), `library:${v.user_id}:bank:${v.bank_id}`)).not.toContain("草稿");
    expect(await readBank(code)).toBe("closed");
    await admin("restore", code);
    expect(await read(code)).toMatchObject({ title: "自然" });
  });
});

describe("管理者下架", () => {
  it("代碼說得出是下架；別的老師加入的那份從帳號拿掉，另一台裝置也帶不回來", async () => {
    const got = await read(await share());
    const { cursor } = await sync("u2", [joined(got)]);
    await admin("remove", got.code);
    expect(await readBank(got.code)).toBe("removed");
    expect(await follow(got)).toEqual({ id: got.id, state: "removed" });
    // 第一台同步：就算剛好帶著同一份，也會收到刪除
    const first = await sync("u2", [joined(got, T + 5)], { cursor });
    expect(first.takenDown).toEqual([got.id]);
    expect(first.items).toMatchObject([{ id: got.id, data: null }]);
    // 另一台還有舊的，改過也帶不回來
    const other = await sync("u2", [joined(got, Date.now() + 60_000)], { cursor });
    expect(other.items.at(-1)).toMatchObject({ id: got.id, data: null });
    expect((await sync("u2")).items.filter((i) => i.data)).toEqual([]);
  });

  it("作者的原稿還在但不能再共享，改了內容也一樣；刪掉帳號之後別人那份照樣算下架", async () => {
    const code = await share();
    await admin("remove", code);
    const { sharing, items } = await sync("u1", [bank("自然", T + 1, { title: "改名" })]);
    expect(sharing.banks["自然"]).toMatchObject({ open: false, reason: "hidden" }); // 新的一版：要管理者再看
    expect(items).toEqual([]);
    await setLevel("u1", "自然", "public");
    await sync("u1", [bank("自然", T + 2, { questions: [6, 7, 8, 9, 10].map((n) => q(String(n))) })]);
    expect(await state()).toEqual({ 自然: "hidden" });
    await deleteUser("u1");
    expect(await readBank(code)).toBe("removed");
  });

  it("另存的副本留著，但同樣的內容要管理者看過才能共享：換順序、加空白標點、改名也認得", async () => {
    const got = await read(await share());
    await admin("remove", got.code);
    const same = got.questions.toReversed().map((x, i) => ({ ...x, id: `new${i}`, text: `${x.text} ？` }));
    await sync("u2", [bank("副本", T, { questions: same }), bank("別的")]);
    expect(await state("u2")).toEqual({ 副本: "hidden", 別的: true });
    await setLevel("u2", "副本", "public");
    expect(await state("u2")).toEqual({ 副本: "hidden", 別的: true });
  });

  it("恢復之後，作者下次同步就能再共享；被移除的不會自己回來", async () => {
    const got = await read(await share());
    await sync("u2", [joined(got)]);
    await admin("remove", got.code);
    await sync("u2");
    await admin("restore", got.code);
    expect((await sync("u1")).sharing.banks["自然"]).toMatchObject({ open: true });
    expect(await read(got.code)).toBeTruthy();
    expect((await sync("u2")).items.filter((i) => i.data)).toEqual([]);
  });
});

describe("讀到一半時變動了", () => {
  it.each([
    ["改成只有自己", () => setLevel("u1", "自然", "private")],
    ["刪除題庫", () => sync("u1", [gone("自然", T + 1)])],
    ["刪除帳號", () => deleteUser("u1")],
  ])("%s：之前開始的讀取晚回來、把舊的存進快取，再讀還是拿不到", async (_, act) => {
    const code = await share();
    // 這次讀取拿到內容了，但還沒寫回快取
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    query.mockImplementation(async (sql, params) => {
      const rows = await pg.query(sql, params);
      if (sql.includes("where s.code = $1")) await held;
      return rows;
    });
    const slow = readBank(code);
    await vi.waitFor(() => expect(query.mock.lastCall?.[0]).toContain("where s.code = $1"));
    query.mockImplementation((sql, params) => pg.query(sql, params));
    await act();
    release();
    expect(await slow).toBeTypeOf("object");
    expect(await readBank(code)).toBe("closed");
    // 過了多久都一樣：快取裡那份舊的不能再回來
    for (const ms of [59_000, 5_000, 3_600_000]) {
      later(ms);
      expect(await readBank(code)).toBe("closed");
    }
  });

  it("Next 過期的快取會先回舊的：超過一小時的不用", async () => {
    const code = await share();
    later(61_000);
    await readBank(code);
    await pg.query("update bank_shares set open = false"); // 沒經過 setLevel，快取不知道
    later(3_598_000);
    expect(await readBank(code)).toBeTypeOf("object");
    later(3_000);
    expect(await readBank(code)).toBe("closed");
  });
});

it("全站猜錯太多時只回快取裡有的，不查資料庫", async () => {
  const { sharing } = await sync("u1", [bank("自然"), bank("數學")]);
  later(61_000);
  await readBank(sharing.banks["自然"].code);
  await readBank(sharing.banks["自然"].code);
  query.mockClear();
  expect(await readBank(sharing.banks["自然"].code, true)).toMatchObject({ title: "自然" });
  await expect(readBank(sharing.banks["數學"].code, true)).rejects.toThrow(NotCached);
  expect(query).not.toHaveBeenCalled();
});

it("同步時收得下加入的題庫、分類與次數；寫壞的不收", () => {
  const from = { code: "K7M3QP", author: "乙", version: 1 };
  const request = (change: Change, more = {}) => ({ userId: "u1", cursor: 0, changes: [change], ...more });
  const plays = { device: "device-1", counts: { a: 3 } };
  expect(isSyncRequest(request(bank("from-a", T, { from })))).toBe(true);
  expect(isSyncRequest(request(bank("from-a", T, { from: { ...from, closed: true } })))).toBe(true);
  expect(isSyncRequest(request(bank("a", T, { grade: 0, subject: "自然", copied: "x" }), { plays }))).toBe(true);
  for (const bad of [bank("自己的", T, { from }), bank("from-a", T, { from: { ...from, code: "00OO11" } }), bank("from-a", T, { from: { ...from, author: "字".repeat(41) } }), bank("from-a", T, { from: "x" }), bank("a", T, { grade: 10 }), bank("a", T, { subject: "魔法" }), bank("a", T, { copied: "x".repeat(33) })])
    expect(isSyncRequest(request(bad))).toBe(false);
  for (const counts of [{ a: 10_001 }, { a: 0 }, { a: 1.5 }, { a: "1" }, Object.fromEntries(Array.from({ length: 51 }, (_, i) => [i, 1]))]) expect(isSyncRequest(request(bank("a"), { plays: { ...plays, counts } }))).toBe(false);
  expect(isSyncRequest({ userId: null, cursor: 0, changes: [], plays })).toBe(false);
});

it("主題與預設輔助設定各人記各人的，只換給的那一項；刪帳號一起刪", async () => {
  const assist = { reading: false, speechRate: 1.2, zhuyin: true };
  expect(await syncPrefs("u1", {})).toEqual({ theme: null, assist: null });
  expect(await syncPrefs("u1", { theme: "night" })).toEqual({ theme: "night", assist: null });
  expect(await syncPrefs("u1", { assist })).toEqual({ theme: "night", assist });
  expect(await syncPrefs("u1", {})).toEqual({ theme: "night", assist });
  expect(await syncPrefs("u2", {})).toEqual({ theme: null, assist: null });
  await deleteUser("u1");
  expect(await syncPrefs("u1", {})).toEqual({ theme: null, assist: null });
});

it("預設輔助設定只收認得的欄位與語速", () => {
  const assist = { reading: true, speechRate: 0.9, zhuyin: false };
  const request = (value: unknown, userId: string | null = "u1") => isSyncRequest({ userId, cursor: 0, changes: [], assist: value });
  expect(request(assist)).toBe(true);
  expect(request(assist, null)).toBe(false);
  for (const bad of [null, "x", { ...assist, speechRate: 9 }, { ...assist, zhuyin: "是" }, { ...assist, more: "x" }, { reading: true }]) expect(request(bad)).toBe(false);
});
