import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SavedBank } from "@/lib/questions/library";
import { noteChanged, plays, resetCache } from "./cache-mock";
import { joinedId } from "./joined-id";
import { flushPlays, playerFrom, playerPass } from "./plays";
import { isPublicSearch, NO_GRADE, placeLabel, queryTerms, titleTerms, UNSORTED, type Cursor, type PublicSearch } from "./public";
import { publishOfficial } from "./official";
import { report, searchPublic } from "./public-server";
import { deleteUser, readBank, readSharing, setAuthor, setOpen } from "./sharing";
import { admin, bank, gone, migrate, pg, q, reset, roster, sync, T } from "./test-db";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => import("./test-db"));
vi.mock("@/lib/short-link", () => import("./cache-mock"));
vi.mock("next/cache", () => import("./cache-mock"));

const all: PublicSearch = { query: "", grade: null, subject: null, official: false, after: null, sort: "new" };
const titles = async (search: Partial<PublicSearch> = {}) => (await searchPublic({ ...all, ...search })).banks.map((b) => b.title);
const codeOf = async (id: string, user = "u1") => (await readSharing(user)).banks[id].code;

beforeAll(migrate);
beforeEach(reset);

describe("共享題庫", () => {
  it("存進帳號就找得到，只放清單要的，題目一題都沒有；沒填年級科目是未分類", async () => {
    await sync("u1", [bank("太陽", T, { questions: [...[1, 2, 3, 4].map((n) => q(String(n))), q("第五題", "hard")] })]);
    const { banks: [got], next } = await searchPublic(all);
    expect(got).toMatchObject({ title: "太陽", author: "穿短褲的姚老師", grade: NO_GRADE, subject: UNSORTED, plays: 0, counts: { easy: 4, normal: 0, hard: 1 } });
    expect(next).toBeNull();
    expect(placeLabel(got.grade, got.subject)).toBe("未分類");
    expect(JSON.stringify(got)).not.toMatch(/王大明|u1|題目|第五題/);
    // 加入走代碼，id 跟用代碼加入的是同一個
    expect(await readBank(got.code)).toMatchObject({ id: got.id });
    const { rows } = await pg.query("select * from public_banks");
    expect(JSON.stringify(rows)).not.toContain("第五題");
  });

  it("存之前就選只有自己的，一刻都沒有公開；之後在清單上打開以清單為準", async () => {
    await sync("u1", [bank("a", T, { private: true })]);
    expect((await searchPublic(all)).banks).toEqual([]);
    expect((await readSharing("u1")).banks.a).toMatchObject({ open: false, reason: "private" });
    await setOpen("u1", "a", true);
    expect((await searchPublic(all)).banks).toHaveLength(1);
    // 新增時選只有自己、剛好跟共享中的同名，會存成同一份：照最後這次的
    await sync("u1", [bank("a", T + 1, { private: true })]);
    expect((await searchPublic(all)).banks).toEqual([]);
  });

  it("用關鍵字、年級、科目找；每個詞都要符合", async () => {
    await sync("u1", [bank("三年級自然：太陽", T, { grade: 3, subject: "自然" })]);
    await sync("u1", [bank("分數加減 ABC", T, { grade: 4, subject: "數學" })]);
    await sync("u1", [bank("太空與月亮", T, { subject: "自然" })]);
    expect(await titles()).toEqual(["太空與月亮", "分數加減 ABC", "三年級自然：太陽"]);
    expect(await titles({ query: "太陽" })).toEqual(["三年級自然：太陽"]);
    expect(await titles({ query: "太" })).toEqual(["太空與月亮", "三年級自然：太陽"]);
    expect(await titles({ query: "abc" })).toEqual(["分數加減 ABC"]);
    expect(await titles({ query: "太陽 三年級" })).toEqual(["三年級自然：太陽"]);
    expect(await titles({ query: "陽太" })).toEqual([]);
    expect(await titles({ query: "%" })).toEqual([]);
    expect(await titles({ subject: "自然" })).toEqual(["太空與月亮", "三年級自然：太陽"]);
    expect(await titles({ grade: 4 })).toEqual(["分數加減 ABC"]);
    expect(await titles({ grade: NO_GRADE, query: "月亮" })).toEqual(["太空與月亮"]);
  });

  it("官方題庫在 108 課綱分類，超過 50 份也放得進去；重跑只更新有改的，代碼不變", async () => {
    const official = Array.from({ length: 52 }, (_, i) => ({ ...(bank(`g${i}`, T, { grade: (i % 9) + 1, subject: "數學" }).data as SavedBank) }));
    await sync("u1", [bank("老師的", T, { grade: 1 })]);
    expect((await publishOfficial(official, { dryRun: true })).written).toHaveLength(52);
    expect(await titles({ official: true })).toEqual([]);
    await publishOfficial(official);
    const { rows } = await pg.query<{ n: number }>("select count(*)::int as n from public_banks where user_id = 'teachbox100'");
    expect(rows[0].n).toBe(52);
    const first = await searchPublic({ ...all, official: true });
    expect(first.banks[0]).toMatchObject({ grade: 1, author: "TeachBox100" });
    expect(await titles({ official: true, grade: 1 })).not.toContain("老師的");
    expect(await titles({ grade: 1 })).toContain("老師的");
    // 照年級排，同年級照科目，一次給完
    const ordered = await searchPublic({ ...all, official: true, sort: "grade" });
    expect(ordered.banks).toHaveLength(52);
    expect(ordered.next).toBeNull();
    expect(ordered.banks.map((b) => b.grade)).toEqual(ordered.banks.map((b) => b.grade).toSorted((a, b) => a - b));
    expect(isPublicSearch({ ...all, sort: "grade" })).toBe(false);
    await publishOfficial([{ ...official[9], id: "zh", title: "國語", subject: "國語文" }]);
    await noteChanged(["public-banks"]);
    expect((await titles({ official: true, sort: "grade" }))[0]).toBe("國語");
    const code = await codeOf("g0", "teachbox100");
    const again = await publishOfficial(official.map((b) => (b.id === "g0" ? { ...b, title: "改過" } : b)));
    expect(again).toEqual({ written: ["改過"], codes: [code] });
    await noteChanged(["public-banks"]);
    expect(await titles({ official: true, query: "改過" })).toEqual(["改過"]);
  });

  it("官方題庫被三個人檢舉也不會被藏起來，但管理者看得到", async () => {
    const mine = bank("g0", T, { subject: "數學" }).data as SavedBank;
    await publishOfficial([mine]);
    const code = await codeOf("g0", "teachbox100");
    for (const who of ["u1", "u2", "u3"]) expect(await report(who, code, "wrong")).toBe("ok");
    await noteChanged(["public-banks"]);
    expect(await titles({ official: true })).toHaveLength(1);
    // 檢舉還是記著，管理者看得到
    expect((await pg.query("select 1 from bank_reports where not handled")).rows).toHaveLength(3);
  });

  it.each(["new", "plays"] as const)("照 %s 排時分頁不漏也不重複", async (sort) => {
    const ids = Array.from({ length: 45 }, (_, i) => `b${i}`);
    for (const id of ids) await sync("u1", [bank(id)]);
    await pg.exec("update public_banks set plays = seq % 3");
    const seen: string[] = [];
    const counts: number[] = [];
    let after: Cursor | null = null;
    do {
      const page = await searchPublic({ ...all, sort, after });
      seen.push(...page.banks.map((b) => b.title));
      counts.push(...page.banks.map((b) => b.plays));
      after = page.next;
    } while (after);
    expect(new Set(seen).size).toBe(45);
    expect(seen).toHaveLength(45);
    if (sort === "new") expect(seen).toEqual(ids.toReversed());
    else expect(counts).toEqual(counts.toSorted((a, b) => b - a));
  });

  it("作者改了題庫、分類或名字，跟著變", async () => {
    await sync("u1", [bank("a", T, { title: "太陽" })]);
    await titles();
    await sync("u1", [bank("a", T + 1, { title: "月亮", grade: 5, subject: "自然" })]);
    await setAuthor("u1", "阿明老師");
    expect((await searchPublic(all)).banks).toMatchObject([{ title: "月亮", author: "阿明老師", grade: 5, subject: "自然" }]);
    expect(await titles({ query: "太陽" })).toEqual([]);
  });

  it.each([
    ["改成只有自己", () => setOpen("u1", "a", false)],
    ["刪除題庫", () => sync("u1", [gone("a", T + 1)])],
    ["刪除帳號", () => deleteUser("u1")],
  ])("%s，馬上找不到", async (_, act) => {
    await sync("u1", [bank("a")]);
    expect(await titles()).toEqual(["a"]);
    await act();
    expect(await titles()).toEqual([]);
    expect((await pg.query("select 1 from public_banks")).rows).toHaveLength(0);
  });
});

describe("檢舉", () => {
  it("3 個不同的人才隱藏：找不到、代碼停用，但不是下架；同一人算一次，作者自己不算", async () => {
    await sync("u1", [bank("a")]);
    const code = await codeOf("a");
    expect(await report("u1", code, "wrong")).toBe("own");
    for (const who of ["u2", "u2", "u2", "u3"]) expect(await report(who, code, "copyright")).toBe("ok");
    expect(await titles()).toEqual(["a"]);
    expect(await readBank(code)).toBeTypeOf("object");
    expect(await report("u4", code, "privacy")).toBe("ok");
    expect(await titles()).toEqual([]);
    expect(await readBank(code)).toBe("closed");
    expect((await readSharing("u1")).banks.a).toMatchObject({ open: false, reason: "hidden" });
    expect(await report("u5", code, "privacy")).toBe("missing");
  });

  it("作者切換一下，檢舉數與隱藏都洗不掉", async () => {
    await sync("u1", [bank("a")]);
    const code = await codeOf("a");
    const flip = async () => {
      await setOpen("u1", "a", false);
      await setOpen("u1", "a", true);
    };
    for (const who of ["u2", "u3"]) await report(who, code, "copyright");
    await flip();
    await report("u4", code, "copyright");
    await flip();
    expect(await titles()).toEqual([]);
    expect(await readBank(code)).toBe("closed");
  });

  const hide = async (code: string) => {
    for (const who of ["u2", "u3", "u4"]) await report(who, code, "copyright");
  };
  const reasonOf = async (id: string, user: string) => (await readSharing(user)).banks[id]?.reason;
  const copy = (id: string, from = "a") => bank(id, T, { title: `${id}的名稱`, questions: [5, 3, 1, 2, 4].map((n) => ({ ...q(`${from}${n}`), id: `new${n}`, text: `題 目${from}${n}？\u200b` })) });

  it("同內容的別份一起隱藏；另存、刪掉重建、換帳號都不能再放出來", async () => {
    await sync("u1", [bank("a")]);
    await sync("u5", [copy("早就共享的")]);
    expect(await titles()).toHaveLength(2);
    const [code, other] = [await codeOf("a"), await codeOf("早就共享的", "u5")];
    await hide(code);
    expect(await titles()).toEqual([]);
    expect(await readBank(other)).toBe("closed");
    // 同帳號另存
    await sync("u1", [copy("另存")]);
    expect(await reasonOf("另存", "u1")).toBe("hidden");
    // 作者刪掉帳號，待處理的雜湊還在；裡面沒有內容與作者
    await deleteUser("u1");
    expect((await pg.query("select joined_id from flagged_versions where joined_id = $1", [joinedId(code)])).rows).toHaveLength(1);
    await sync("u6", [copy("換帳號重建")]);
    await setOpen("u6", "換帳號重建", true);
    expect(await reasonOf("換帳號重建", "u6")).toBe("hidden");
    expect(await titles()).toEqual([]);
  });

  it("open 還沒更新到的那一瞬間，擋下的也讀不到", async () => {
    await sync("u1", [bank("a")]);
    const code = await codeOf("a");
    await hide(code);
    await pg.exec("update bank_shares set open = true, reason = null");
    resetCache();
    expect(await titles()).toEqual([]);
    expect(await readBank(code)).toBe("closed");
  });

  it("檢舉到一半作者改內容：檢舉過的每一版都擋", async () => {
    await sync("u1", [bank("a")]);
    const code = await codeOf("a");
    await report("u2", code, "copyright");
    await report("u3", code, "copyright");
    await sync("u1", [bank("a", T + 1, { questions: [1, 2, 3, 4, 5].map((n) => q(`改${n}`)) })]);
    await report("u4", code, "copyright");
    await sync("u5", [copy("舊版"), copy("新版", "改")]);
    expect([await reasonOf("舊版", "u5"), await reasonOf("新版", "u5")]).toEqual(["hidden", "hidden"]);
  });

  it("管理者放行：馬上恢復；沒改過的再檢舉不算，改了名稱或解析，以前檢舉的人可以再檢舉", async () => {
    await sync("u1", [bank("a")]);
    const code = await codeOf("a");
    await hide(code);
    await admin("restore", code);
    expect(await titles()).toEqual(["a"]);
    await hide(code);
    await report("u5", code, "privacy");
    expect(await titles()).toEqual(["a"]);
    // 拿同樣內容的副本去檢舉，也不能連帶把放行的那份弄下來
    await sync("u6", [copy("副本")]);
    for (const who of ["u2", "u3", "u4"]) await report(who, await codeOf("副本", "u6"), "copyright");
    expect(await titles()).toEqual(["a"]);
    await sync("u1", [bank("a", T + 1)]);
    expect(await titles()).toEqual(["a"]);
    await sync("u1", [bank("a", T + 2, { title: "改成難聽的名稱" })]);
    expect(await reasonOf("a", "u1")).toBe("hidden"); // 改過就不是放行的那一版，內容又跟被擋的副本一樣
  });

  it("放行之後改了內容，同樣三個人再檢舉就重新隱藏", async () => {
    await sync("u1", [bank("a")]);
    const code = await codeOf("a");
    await hide(code);
    await admin("restore", code);
    await sync("u1", [bank("a", T + 1, { title: "改名" })]);
    await report("u2", code, "unfit");
    await report("u3", code, "unfit");
    expect(await titles()).toEqual(["改名"]);
    await report("u4", code, "unfit");
    expect(await titles()).toEqual([]);
  });

  it("隱藏時出現學生姓名，放行也不會放出去", async () => {
    await sync("u1", [bank("a", T, { title: "陳小華的題庫" })]);
    const code = await codeOf("a");
    await hide(code);
    await sync("u1", [roster(["陳小華"])]);
    await admin("restore", code);
    expect(await titles()).toEqual([]);
    await sync("u1");
    expect(await reasonOf("a", "u1")).toBe("names");
  });

  it("控制字元與左右翻轉的字不會進共享題庫", async () => {
    await sync("u1", [bank("a", T, { title: "正常\u001b[2J\u202e題庫\n假的一行", questions: [1, 2, 3, 4, 5].map((n) => ({ ...q(String(n)), text: `\u0007題目\u2066${n}` })) })]);
    const { rows } = await pg.query<{ all: string }>("select title as all from public_banks");
    expect(rows[0].all).not.toMatch(/\p{C}/u);
    expect(await titles()).toEqual(["正常 [2J題庫 假的一行"]);
  });

  it("只有自己的不能檢舉；檢舉的人刪帳號，紀錄一起刪掉", async () => {
    await sync("u1", [bank("a")]);
    const code = await codeOf("a");
    await report("u2", code, "wrong");
    await deleteUser("u2");
    expect((await pg.query("select 1 from bank_reports")).rows).toHaveLength(0);
    await setOpen("u1", "a", false);
    expect(await report("u3", code, "wrong")).toBe("missing");
  });
});

describe("大家玩過幾局", () => {
  const flush = () => {
    plays.claimed = false;
    return flushPlays();
  };
  const total = async () => (await readSharing("u1")).banks.a.plays;

  it("整批寫回不漏也不重複：兩個請求同時寫、寫完沒清掉又重來都只算一次", async () => {
    await sync("u1", [bank("a"), bank("b")]);
    const [a, b] = [joinedId(await codeOf("a")), joinedId(await codeOf("b"))];
    plays.buckets.set("2026-12-28T01", { [a]: 3, [b]: 1, "from-刪掉了": 9 });
    plays.buckets.set("2026-12-28T02", { [a]: 2 });
    await Promise.all([flush(), flush()]);
    expect(await total()).toBe(5);
    plays.buckets.set("2026-12-28T02", { [a]: 2 }); // 上次寫完，還沒清掉就斷線
    await flush();
    expect(await total()).toBe(5);
    plays.buckets.set("2026-12-28T03", { [a]: 1 });
    await flush();
    expect((await searchPublic({ ...all, sort: "plays" })).banks.map((x) => [x.title, x.plays])).toEqual([["a", 6], ["b", 1]]);
  });

  it("寫到一半失敗，下次補上", async () => {
    await sync("u1", [bank("a")]);
    plays.buckets.set("2026-12-28T01", { [joinedId(await codeOf("a"))]: 3 });
    await pg.exec("alter table public_banks rename to away");
    plays.claimed = false;
    await expect(flushPlays()).rejects.toThrow();
    await pg.exec("alter table away rename to public_banks");
    await flush();
    expect(await total()).toBe(3);
  });

  it("收回再共享數字還在，刪除題庫就歸零", async () => {
    await sync("u1", [bank("a")]);
    plays.buckets.set("2026-12-28T01", { [joinedId(await codeOf("a"))]: 3 });
    await flush();
    await setOpen("u1", "a", false);
    await setOpen("u1", "a", true);
    expect((await searchPublic(all)).banks[0].plays).toBe(3);
    await sync("u1", [gone("a", T + 1)]);
    await sync("u1", [bank("a", T + 2)]);
    expect(await total()).toBe(0);
  });

  it("通行證只認我們發的", () => {
    expect(playerFrom(playerPass("u1"))).toBe("u1");
    for (const bad of ["u1.0", playerPass("u1").replace("u1", "u2"), "", null]) expect(playerFrom(bad)).toBeNull();
  });
});

describe("自己用過幾次", () => {
  const mine = async (user = "u1") => (await readSharing(user)).mine;
  const from = (device: string, counts: Record<string, number>) => ({ sent: { device, counts } });

  it("兩台裝置加起來；重送不會多算；題庫不會因此重寫", async () => {
    await sync("u1", [bank("a")]);
    const rev = async () => (await pg.query<{ rev: number }>("select rev from library")).rows[0].rev;
    const before = await rev();
    await sync("u1", [], from("device-1", { a: 3 }));
    await sync("u1", [], from("device-1", { a: 3 }));
    await sync("u1", [], from("device-2", { a: 2, 沒有這份: 9 }));
    expect(await mine()).toEqual({ a: 5 });
    expect(await rev()).toBe(before);
    expect((await readSharing("u1")).banks.a.plays).toBe(0); // 不算進大家的
    expect(await mine("u2")).toEqual({});
  });

  it("裝置太多時併成一列，總數不變；刪除題庫一起刪", async () => {
    await sync("u1", [bank("a")]);
    for (let i = 0; i < 25; i++) await sync("u1", [], from(`device-${i}`, { a: 1 }));
    expect(await mine()).toEqual({ a: 25 });
    expect((await pg.query("select 1 from my_plays")).rows.length).toBeLessThan(21);
    await sync("u1", [gone("a", T + 1)]);
    expect((await pg.query("select 1 from my_plays")).rows).toHaveLength(0);
  });
});

it("名稱拆成單字與相鄰兩字，標點與全形不影響", () => {
  expect(titleTerms("太陽・ＡＢ")).toEqual(["太", "陽", "a", "b", "太陽", "陽a", "ab"]);
  expect(queryTerms(" 太陽系  月 ")).toEqual(["太陽", "陽系", "月"]);
});

it("搜尋條件不對的不收", () => {
  expect(isPublicSearch({ ...all, query: "自然", grade: 3, subject: "自然", after: [1, 20] })).toBe(true);
  expect(isPublicSearch({ ...all, grade: NO_GRADE, subject: UNSORTED })).toBe(true);
  for (const bad of [null, {}, { ...all, query: "字".repeat(21) }, { ...all, grade: 10 }, { ...all, subject: "體育課" }, { ...all, after: 1 }, { ...all, after: ["1", 2] }, { ...all, sort: "x" }]) expect(isPublicSearch(bad)).toBe(false);
});
