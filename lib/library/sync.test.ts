import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLessonLibrary } from "@/lib/lessons/library";
import { useQuestionLibrary } from "@/lib/questions/library";
import { useRosterLibrary } from "@/lib/rosters/library";
import { LIMITS, MAX_ITEM_BYTES, type Change, type SyncRequest } from "./items";
import { noteRestored, useSyncState } from "./state";
import { batches, local, merge, pending, sendable, settledKeys } from "./sync";

const item = (id: string, updatedAt: number, name = "甲") => ({ id, title: id, names: [name], updatedAt });
const change = (id: string, updatedAt: number, name = "甲"): Change => ({ kind: "roster", id, updatedAt, data: item(id, updatedAt, name) });

describe("這台有哪些改動要送", () => {
  it("新的、改過的、親手刪掉的才送", () => {
    const items = [change("沒動", 1), change("改過", 5), change("新的", 3)];
    const known = { "roster:沒動": 1, "roster:改過": 2, "roster:刪掉": 1 };
    expect(pending(items, known, { "roster:刪掉": 9 })).toEqual([change("改過", 5), change("新的", 3), { kind: "roster", id: "刪掉", updatedAt: 9, data: null }]);
  });

  it("課程跟題庫、名單一起算", () => {
    expect(pending([], {}, { "lesson:g1": 9 })).toEqual([{ kind: "lesson", id: "g1", updatedAt: 9, data: null }]);
  });

  it("東西不見了但不是老師刪的，不會叫雲端刪", () => {
    expect(pending([], { "roster:a": 1, "bank:b": 1 }, {})).toEqual([]);
  });
});

describe("雲端收不下的不重送", () => {
  const full = Object.fromEntries(Array.from({ length: LIMITS.roster }, (_, i) => [`roster:r${i}`, 1]));
  it("份數滿了：新的先留著，改既有的照送；這次有刪就補上", () => {
    expect(sendable([change("新的", 1), change("r0", 2)], full)).toEqual([change("r0", 2)]);
    const gone: Change = { kind: "roster", id: "r1", updatedAt: 2, data: null };
    expect(sendable([change("新的", 1), change("又一班", 1), gone], full)).toEqual([change("新的", 1), gone]);
  });

  it("太大的不送，不會拖累其他份", () => {
    expect(sendable([change("大", 1, "甲".repeat(MAX_ITEM_BYTES)), change("小", 1)], {})).toEqual([change("小", 1)]);
  });
});

/** 只放得下 limit 個字的瀏覽器 */
function smallStorage(limit: number) {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if ([...map].reduce((n, [key, old]) => n + (key === k ? 0 : old.length), v.length) > limit) throw new Error("QuotaExceededError");
      map.set(k, v);
    },
    removeItem: (k: string) => void map.delete(k),
  };
}

describe("帳號裡的課程比這台裝置的空間多", () => {
  const photo = (id: string, updatedAt: number) => ({ v: 1 as const, id, title: id, unit: "memory", setup: `setup=${"x".repeat(200_000)}`, bank: null, updatedAt });
  const up = (id: string, updatedAt: number): Change => ({ kind: "lesson", id, updatedAt, data: photo(id, updatedAt) });
  let cloud: Change[];
  let sent: SyncRequest[];
  /** 重新整理：程式重來一次，只剩瀏覽器裡存的 */
  const reload = async () => {
    vi.resetModules();
    const [{ sync, unsynced }, { useSyncState, useSync }, { useLessonLibrary }, { useRosterLibrary }] = await Promise.all([import("./sync"), import("./state"), import("@/lib/lessons/library"), import("@/lib/rosters/library")]);
    return { sync, unsynced, useSyncState, useSync, useLessonLibrary, useRosterLibrary, titles: () => useLessonLibrary.getState().lessons.map((l) => l.id) };
  };
  beforeEach(() => {
    sent = [];
    cloud = Array.from({ length: 6 }, (_, i) => up(`c${i}`, i + 1));
    const localStorage = smallStorage(1_000_000);
    vi.stubGlobal("localStorage", localStorage);
    vi.stubGlobal("window", { localStorage });
    // rev 就是在 cloud 裡的位置
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      const body = JSON.parse(init.body) as SyncRequest;
      sent.push(body);
      for (const c of body.changes) cloud = [...cloud.map((old) => (old.kind === c.kind && old.id === c.id ? { ...old, data: null, updatedAt: -1 } : old)), c];
      const news = cloud.slice(body.cursor).filter((c) => c.updatedAt >= 0 && !body.changes.some((x) => x.id === c.id));
      return Response.json({ user: { id: "u1" }, items: news, cursor: cloud.length, more: false, rejected: [] });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("新的先放，其他留在帳號；重新整理後不會從頭抓、也不重送；刪一堂就補上一堂", async () => {
    let app = await reload();
    app.useSyncState.setState({ user: { id: "u1", email: "", name: "", image: null } });
    app.useRosterLibrary.setState({ rosters: [item("三年二班", 1)] });
    await app.sync();
    const kept = app.titles();
    expect(kept).toEqual(["c5", "c4", "c3"]);
    expect(app.useSync.getState().status).toBe("idle");
    expect(Object.keys(app.useSyncState.getState().skipped).sort()).toEqual(["lesson:c0", "lesson:c1", "lesson:c2"]);

    for (let i = 0; i < 3; i++) {
      app = await reload();
      expect(app.titles()).toEqual(kept);
      sent = [];
      await app.sync();
      expect(sent).toHaveLength(1);
      expect(sent[0].changes).toEqual([]);
      expect(sent[0].cursor).toBeGreaterThan(0);
    }

    // 存新的在當下就說放不下，原本的不動、也不會往雲端送
    const { v: _, updatedAt: __, id: ___, ...draft } = photo("新的", 9);
    expect(app.useLessonLibrary.getState().saveLesson(draft)).toBe(false);
    expect(app.titles()).toEqual(kept);
    expect(app.unsynced()).toBe(0);

    app.useLessonLibrary.getState().removeLesson("c5");
    await app.sync();
    expect(app.titles()).toEqual(["c4", "c3", "c2"]);
    expect(sent.flatMap((s) => s.changes).map((c) => [c.id, c.data])).toEqual([["c5", null]]);
  });

  it("別台把一堂改大到這台放不下：留著這台的舊版，不把舊版送回去", async () => {
    cloud = [up("a", 1), up("b", 1), up("c", 1)];
    let app = await reload();
    app.useSyncState.setState({ user: { id: "u1", email: "", name: "", image: null } });
    await app.sync();
    cloud = [...cloud, { ...up("a", 5), data: { ...photo("a", 5), setup: `setup=${"y".repeat(450_000)}` } }];
    await app.sync();
    app = await reload();
    sent = [];
    await app.sync();
    expect(app.useLessonLibrary.getState().lessons.find((l) => l.id === "a")?.updatedAt).toBe(1);
    expect(sent.flatMap((s) => s.changes)).toEqual([]);
    expect(app.unsynced()).toBe(0);
  });

  it("瀏覽器資料掉了一份：重新抓回來，其他的不用重送", async () => {
    cloud = [up("a", 1), up("b", 1)];
    const app = await reload();
    app.useSyncState.setState({ user: { id: "u1", email: "", name: "", image: null } });
    await app.sync();
    app.useLessonLibrary.setState((s) => ({ lessons: s.lessons.filter((l) => l.id !== "a") }));
    sent = [];
    await app.sync();
    expect(app.titles().sort()).toEqual(["a", "b"]);
    expect(sent.flatMap((s) => s.changes)).toEqual([]);
  });
});

it("改動多的時候分包，一份都不漏；沒有改動也有一包", () => {
  const all = Array.from({ length: 230 }, (_, i) => change(`r${i}`, i));
  const packs = batches(all, 2_000);
  expect(packs.flat()).toEqual(all);
  expect(packs.every((p) => p.length === 1 || JSON.stringify(p).length < 2_300)).toBe(true);
  expect(batches([])).toEqual([[]]);
});

describe("雲端送來的併進這台", () => {
  it("換成新的、拿掉刪掉的、加上沒有的，別種東西不動", () => {
    const mine = [item("a", 1), item("b", 1), item("c", 1)];
    const got = merge(mine, "roster", [change("a", 2, "新"), { kind: "roster", id: "b", updatedAt: 2, data: null }, change("d", 2), { kind: "bank", id: "c", updatedAt: 9, data: null }]);
    expect(got).toEqual([item("a", 2, "新"), item("c", 1), item("d", 2)]);
  });

  it("等回應的時候這台又改過，留這台的", () => {
    expect(merge([item("a", 5, "剛改")], "roster", [change("a", 3, "雲端")])).toEqual([item("a", 5, "剛改")]);
    expect(merge([item("a", 5, "剛改")], "roster", [{ kind: "roster", id: "a", updatedAt: 3, data: null }])).toEqual([item("a", 5, "剛改")]);
  });
});

it("名單比題庫先送：名單小，分包時先到", () => {
  useQuestionLibrary.setState({ banks: [{ id: "b", title: "b", questions: [], off: [], updatedAt: 1 }] });
  useRosterLibrary.setState({ rosters: [item("r", 1)] });
  expect(local().map((c) => c.kind)).toEqual(["roster", "bank"]);
});

describe("主題跟著帳號", () => {
  const user = { id: "u1", email: "", name: "", image: null };
  let cloud: string | null;
  let sent: (string | undefined)[];
  let during: () => void;
  const start = async (local: string | null, known: string | null) => {
    vi.resetModules();
    const localStorage = smallStorage(1_000_000);
    if (local) localStorage.setItem("home-theme", local);
    vi.stubGlobal("localStorage", localStorage);
    vi.stubGlobal("window", { localStorage });
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      const { theme } = JSON.parse(init.body) as SyncRequest;
      sent.push(theme);
      if (theme) cloud = theme;
      const answer = Response.json({ user, items: [], cursor: 1, more: false, rejected: [], theme: cloud });
      during();
      return answer;
    });
    const [{ sync }, { useSyncState }, { getTheme, setTheme }] = await Promise.all([import("./sync"), import("./state"), import("@/components/home/theme")]);
    useSyncState.setState({ user, theme: known as never });
    return { sync, getTheme, setTheme };
  };
  beforeEach(() => {
    sent = [];
    cloud = "winter";
    during = () => {};
  });
  afterEach(() => vi.unstubAllGlobals());

  it("這台換過就送上去，送過不重送；別台換的這台跟上", async () => {
    const app = await start("night", "winter");
    await app.sync();
    await app.sync();
    expect(sent).toEqual(["night", undefined]);
    cloud = "canyon";
    await app.sync();
    expect(app.getTheme()).toBe("canyon");
  });

  it("沒選過的不送，雲端也沒有就維持跟著月份", async () => {
    cloud = null;
    const app = await start(null, null);
    await app.sync();
    expect(sent).toEqual([undefined]);
    expect(localStorage.getItem("home-theme")).toBeNull();
  });

  it("等回應的時候又換一次，留最後換的，下一趟再送", async () => {
    const app = await start("night", "winter");
    during = () => {
      app.setTheme("spring");
      during = () => {};
    };
    await app.sync();
    expect(app.getTheme()).toBe("spring");
    await app.sync();
    expect(cloud).toBe("spring");
  });
});

describe("預設輔助設定跟著帳號", () => {
  const user = { id: "u1", email: "", name: "", image: null };
  const quiet = { reading: false, speechRate: 1.2, zhuyin: true };
  let cloud: object | null;
  let sent: unknown[];
  const start = async () => {
    vi.resetModules();
    const localStorage = smallStorage(1_000_000);
    vi.stubGlobal("localStorage", localStorage);
    vi.stubGlobal("window", { localStorage });
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      const { assist } = JSON.parse(init.body) as SyncRequest;
      sent.push(assist);
      if (assist) cloud = assist;
      return Response.json({ user, items: [], cursor: 1, more: false, rejected: [], theme: null, assist: cloud });
    });
    const [{ sync }, { useSyncState }, defaults] = await Promise.all([import("./sync"), import("./state"), import("@/lib/assist-defaults")]);
    useSyncState.setState({ user });
    return { sync, ...defaults };
  };
  beforeEach(() => {
    sent = [];
    cloud = null;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("沒設過不送；設過送一次，別台改的這台跟上", async () => {
    const app = await start();
    await app.sync();
    app.setAssist(quiet);
    await app.sync();
    await app.sync();
    expect(sent).toEqual([undefined, quiet, undefined]);
    // 資料庫回來的欄位順序不一定一樣，不能當成又改了
    cloud = { zhuyin: false, reading: true, speechRate: 0.7 };
    await app.sync();
    await app.sync();
    expect(app.chosenAssist()).toEqual({ reading: true, speechRate: 0.7, zhuyin: false });
    expect(sent.slice(3)).toEqual([undefined, undefined]);
  });
});

describe("這台的時鐘比較慢", () => {
  const HOUR = 3_600_000;
  const cloudAt = 1_800_000_000_000;
  beforeEach(() => {
    vi.useFakeTimers({ now: cloudAt - HOUR });
    useSyncState.setState({ user: { id: "u1", email: "", name: "", image: null }, known: { "bank:b": cloudAt, "roster:r": cloudAt, "lesson:l": cloudAt }, removed: {} });
  });
  afterEach(() => void vi.useRealTimers());

  it("改、刪、復原別台剛存過的，時間都比雲端新，不會幾秒後變回去", () => {
    useQuestionLibrary.setState({ banks: [{ id: "b", title: "自然", questions: [], off: [], updatedAt: cloudAt }] });
    useRosterLibrary.setState({ rosters: [{ id: "r", title: "三年二班", names: ["甲"], updatedAt: cloudAt }] });
    useLessonLibrary.setState({ lessons: [{ v: 1, id: "l", title: "課", unit: "wheel", setup: "setup=x", bank: null, updatedAt: cloudAt }] });
    useQuestionLibrary.getState().saveBank({ id: "b", title: "改過", questions: [], off: [] });
    useRosterLibrary.getState().saveRoster({ id: "r", title: "改過", names: ["乙"] });
    useLessonLibrary.getState().saveLesson({ id: "l", title: "改過", unit: "wheel", setup: "setup=x", bank: null });
    for (const { updatedAt } of local()) expect(updatedAt).toBeGreaterThan(cloudAt);
    const [bank] = useQuestionLibrary.getState().banks;
    useSyncState.setState({ known: { "bank:b": bank.updatedAt } });
    useQuestionLibrary.getState().removeBank("b");
    const gone = useSyncState.getState().removed["bank:b"];
    expect(gone).toBeGreaterThan(bank.updatedAt);
    expect(noteRestored("bank", bank).updatedAt).toBeGreaterThan(gone);
  });
});

describe("同步途中打開或停止了分享", () => {
  it("之前送出去的那一趟回來，不蓋掉剛打開的連結", async () => {
    vi.resetModules();
    const [{ sync }, { useSyncState, NOBODY }] = await Promise.all([import("./sync"), import("./state")]);
    const user = { id: "u1", email: "a@example.com", name: "甲", image: null };
    const link = { l1: { id: "abcdEFGH", basis: "b" } };
    useSyncState.setState({ ...NOBODY, user });
    let answer: (() => void) | undefined;
    vi.stubGlobal("sessionStorage", { removeItem() {}, getItem: () => null, setItem() {} });
    vi.stubGlobal("localStorage", { removeItem() {}, getItem: () => null, setItem() {} });
    vi.stubGlobal("fetch", () => new Promise((done) => { answer = () => done(Response.json({ user, items: [], cursor: 1, more: false, rejected: [], links: {} })); }));
    const running = sync();
    await vi.waitFor(() => expect(answer).toBeDefined());
    useSyncState.setState({ links: link });
    answer!();
    await running;
    expect(useSyncState.getState().links).toEqual(link);
    vi.unstubAllGlobals();
  });
});

describe("這台的時鐘快一天", () => {
  const future = Date.now() + 86_400_000;
  it.each([["改過", change("a", 5, "乙")], ["刪掉", { kind: "roster", id: "a", updatedAt: 5, data: null } as Change]])("這台沒有動過的，別台%s的一律收下", (_, incoming) => {
    const mine = [item("a", future, "舊的")];
    const clean = settledKeys(mine.map((data) => ({ kind: "roster", id: "a", updatedAt: future, data })), { "roster:a": future });
    expect(merge(mine, "roster", [incoming], clean)).toEqual(incoming.data ? [item("a", 5, "乙")] : []);
    // 這台改過、還沒送出去的留著
    expect(merge(mine, "roster", [incoming], settledKeys([], { "roster:a": 1 }))).toEqual(mine);
  });
});

it("兩個分頁都在問要不要加入：另一頁答過了，這一頁再答也不動教材", async () => {
  vi.resetModules();
  const store = new Map<string, string>();
  const localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("window", { localStorage, addEventListener() {} });
  vi.stubGlobal("document", { addEventListener() {} });
  vi.stubGlobal("sessionStorage", { removeItem() {}, getItem: () => null, setItem() {} });
  vi.stubGlobal("history", { replaceState() {} });
  vi.stubGlobal("location", { search: "?signed-in=1", pathname: "/my/lessons", hash: "" });
  const user = { id: "u1", email: "a@example.com", name: "甲", image: null };
  vi.stubGlobal("fetch", async () => Response.json({ user, items: [], cursor: 1, more: false, rejected: [] }));
  const [{ watch, join }, { useSync, useSyncState }, { useRosterLibrary }] = await Promise.all([import("./sync"), import("./state"), import("@/lib/rosters/library")]);
  useRosterLibrary.setState({ rosters: [item("訪客的班", 1)] });
  watch();
  await vi.waitFor(() => expect(useSync.getState().asking).not.toBeNull());
  // 另一個分頁選了不加入：訪客的收起來，換成帳號的
  store.set("library-guest", "訪客那份");
  useSyncState.setState({ user });
  useRosterLibrary.setState({ rosters: [item("帳號的班", 1)] });
  join(false);
  expect(store.get("library-guest")).toBe("訪客那份");
  expect(useRosterLibrary.getState().rosters).toEqual([item("帳號的班", 1)]);
  expect(useSync.getState().asking).toBeNull();
  await vi.waitFor(() => expect(useSync.getState().status).toBe("idle")); // 同步跑完才收掉假的瀏覽器
  vi.unstubAllGlobals();
});

it("剛對過、沒有改動時，再開一頁不問雲端；有改動、過了五分鐘或在教材頁過了一分鐘才問", async () => {
  const store = new Map<string, string>();
  const localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  const location = { search: "", pathname: "/quiz/morris", hash: "" };
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("window", { localStorage, addEventListener() {} });
  vi.stubGlobal("document", { addEventListener() {} });
  vi.stubGlobal("sessionStorage", { removeItem() {}, getItem: () => null, setItem() {} });
  vi.stubGlobal("location", location);
  const user = { id: "u1", email: "a@example.com", name: "甲", image: null };
  let asked = 0;
  vi.stubGlobal("fetch", async () => (asked++, Response.json({ user, items: [], cursor: 1, more: false, rejected: [] })));
  vi.useFakeTimers({ now: 1_800_000_000_000, toFake: ["Date"] });
  let useKnown: Record<string, number> | null = null;
  /** 換一頁：程式重新載入，等該問的問完 */
  const page = async (path: string) => {
    location.pathname = path;
    vi.resetModules();
    const [{ watch }, { useSyncState, useSync }, rosters] = await Promise.all([import("./sync"), import("./state"), import("@/lib/rosters/library")]);
    if (!useSyncState.getState().user) useSyncState.setState({ user });
    if (useKnown) {
      useSyncState.setState({ known: useKnown });
      rosters.useRosterLibrary.setState({ rosters: [...Object.keys(useKnown).map((key) => item(key.slice(7), 1)), item("多的", 1)] });
    }
    const before = asked;
    watch();
    await new Promise((done) => setTimeout(done, 20));
    return { asked: asked - before, useSync, useSyncState, ...rosters };
  };
  expect((await page("/quiz/morris")).asked).toBe(1);
  expect((await page("/quiz/morris")).asked).toBe(0);
  // 沒有再問，也看得出哪幾份放不進帳號
  const known = Object.fromEntries(Array.from({ length: LIMITS.roster }, (_, i) => [`roster:k${i}`, 1]));
  useKnown = known;
  const full = await page("/quiz/morris");
  expect([full.asked, full.useSync.getState().over]).toEqual([0, ["roster:多的"]]);
  useKnown = null;
  full.useSyncState.setState({ known: {} });
  full.useRosterLibrary.setState({ rosters: [] });
  vi.setSystemTime(Date.now() + 90_000);
  expect((await page("/quiz/morris")).asked).toBe(0);
  const mine = await page("/my/rosters");
  expect(mine.asked).toBe(1);
  mine.useRosterLibrary.setState({ rosters: [item("新的", 9)] });
  expect((await page("/quiz/morris")).asked).toBe(1);
  vi.setSystemTime(Date.now() + 5 * 60_000 + 1);
  expect((await page("/quiz/morris")).asked).toBe(1);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("同步途中改了給誰用：之前送出去的那一趟晚回來，不蓋回舊的", async () => {
  vi.resetModules();
  const [{ sync }, { useSyncState, NOBODY }] = await Promise.all([import("./sync"), import("./state")]);
  const user = { id: "u1", email: "a@example.com", name: "甲", image: null };
  const sharing = (open: boolean) => ({ author: "", player: "", mine: {}, banks: { b: { code: "K7M3QP", open, reason: null, plays: 0 } } });
  useSyncState.setState({ ...NOBODY, user, sharing: sharing(false) });
  let answer: (() => void) | undefined;
  vi.stubGlobal("sessionStorage", { removeItem() {}, getItem: () => null, setItem() {} });
  vi.stubGlobal("localStorage", { removeItem() {}, getItem: () => null, setItem() {} });
  vi.stubGlobal("fetch", () => new Promise((done) => { answer = () => done(Response.json({ user, items: [], cursor: 1, more: false, rejected: [], sharing: sharing(false) })); }));
  const running = sync();
  await vi.waitFor(() => expect(answer).toBeDefined());
  useSyncState.setState({ sharing: sharing(true) });
  answer!();
  await running;
  expect(useSyncState.getState().sharing.banks.b.open).toBe(true);
  vi.unstubAllGlobals();
});
