import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { putJoined, useQuestionLibrary } from "@/lib/questions/library";
import { countPlay, refreshJoined } from "./follow";
import { resetPlays, useBankPlays } from "./my-plays";
import { NOBODY, useSyncState } from "./state";

const bank = (id: string, version: number, title = id) => ({ id: `from-${id}`, code: "K7M3QP", author: "阿明老師", version, title, questions: [{ id: "q", type: "boolean" as const, text: "題目", answer: "是" }] });
const titles = () => useQuestionLibrary.getState().banks.map((b) => b.title);
const answer = (json: object) => new Response(JSON.stringify(json));
const fetched = vi.fn();
beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("fetch", fetched.mockReset());
  useQuestionLibrary.setState({ banks: [] });
  useSyncState.setState(NOBODY);
  resetPlays();
});
afterEach(() => vi.unstubAllGlobals());

it("清單裡原本沒有加入的題庫，之後加了照樣會更新", async () => {
  await refreshJoined();
  expect(fetched).not.toHaveBeenCalled();
  putJoined(bank("a", 1));
  fetched.mockResolvedValue(answer({ banks: [{ id: "from-a", state: "new", bank: bank("a", 2, "新的") }], next: 1 }));
  await refreshJoined();
  expect(titles()).toEqual(["新的"]);
});

it("一次放不完就接著問剩下的；停止分享留著題目；比手上舊的不收", async () => {
  for (const id of ["a", "b", "c"]) putJoined(bank(id, 5));
  fetched
    .mockResolvedValueOnce(answer({ banks: [{ id: "from-c", state: "closed" }, { id: "from-b", state: "new", bank: bank("b", 4, "舊的") }], next: 2 }))
    .mockResolvedValueOnce(answer({ banks: [{ id: "from-a", state: "new", bank: bank("a", 6, "新的") }], next: 1 }));
  await refreshJoined();
  expect(titles()).toEqual(["c", "b", "新的"]);
  expect(useQuestionLibrary.getState().banks[0]).toMatchObject({ questions: [{ text: "題目" }], from: { closed: true } });
});

it("加入超過 50 份：一次問 50 份，全部都會更新", async () => {
  for (let i = 0; i < 55; i++) putJoined(bank(`n${i}`, 1));
  fetched.mockImplementation(async (_url: string, { body }: { body: string }) => {
    const { banks } = JSON.parse(body) as { banks: { id: string }[] };
    if (banks.length > 50) return new Response("{}", { status: 400 }); // 伺服器一次只收 50 份
    return answer({ banks: banks.map(({ id }) => ({ id, state: "new", bank: { ...bank(id.slice(5), 2), title: "新的" } })), next: banks.length });
  });
  await refreshJoined();
  expect(fetched).toHaveBeenCalledTimes(2);
  expect(titles()).toEqual(Array(55).fill("新的"));
});

it("等太久就用上次那份，晚到的新版也不收：這一局已經開始了", async () => {
  putJoined(bank("a", 1));
  fetched.mockImplementation((_url: string, { signal }: RequestInit) => new Promise((_ok, fail) => signal!.addEventListener("abort", () => fail(signal!.reason))));
  await refreshJoined(20);
  expect(titles()).toEqual(["a"]);
});

it("等回應的時候刪掉的不會長回來", async () => {
  putJoined(bank("a", 1));
  fetched.mockImplementation(async () => {
    useQuestionLibrary.setState({ banks: [] });
    return answer({ banks: [{ id: "from-a", state: "new", bank: bank("a", 2) }], next: 1 });
  });
  await refreshJoined();
  expect(titles()).toEqual([]);
});

it("只有明白說下架才拿掉；收回、404、503、斷線都留著", async () => {
  const has = () => useQuestionLibrary.getState().banks.length === 1;
  putJoined(bank("a", 1));
  for (const status of [404, 503]) {
    fetched.mockResolvedValueOnce(new Response("{}", { status }));
    await refreshJoined();
    expect(has()).toBe(true);
  }
  fetched.mockRejectedValueOnce(new TypeError("offline"));
  await refreshJoined();
  expect(has()).toBe(true);
  fetched.mockResolvedValueOnce(answer({ banks: [{ id: "from-a", state: "closed" }], next: 1 }));
  await refreshJoined();
  expect(has()).toBe(true);
  fetched.mockResolvedValueOnce(answer({ banks: [{ id: "from-a", state: "removed" }], next: 1 }));
  await refreshJoined();
  expect(has()).toBe(false);
});

describe("開始一局", () => {
  const own = (id: string) => ({ id, title: id, questions: [], off: [], updatedAt: 1 });
  const share = (open: boolean) => ({ code: "K7M3QP", open, reason: null, plays: 0 });
  const sent = () => fetched.mock.calls.map(([url, { body }]) => [url, JSON.parse(body)]);
  beforeEach(() => void fetched.mockResolvedValue(new Response(null, { status: 204 })));

  it("加入的：自己記一次，也告訴伺服器；幾分鐘內重複開始都不再算；題庫沒有變成改過", () => {
    putJoined(bank("a", 1));
    const before = useQuestionLibrary.getState().banks;
    countPlay("from-a");
    countPlay("from-a");
    expect(sent()).toEqual([["/api/bank-codes/play", { id: "from-a", code: "K7M3QP" }]]);
    expect(useBankPlays.getState().counts).toEqual({ "from-a": 1 });
    expect(useQuestionLibrary.getState().banks).toBe(before);
  });

  it("自己的：共享中兩邊都算，只有自己的只記自己用過；示範題庫不記", () => {
    useQuestionLibrary.setState({ banks: [own("開"), own("關")] });
    useSyncState.setState({ sharing: { ...NOBODY.sharing, player: "u1.x", banks: { 開: share(true), 關: share(false) } } });
    for (const id of ["開", "關", null]) countPlay(id);
    expect(sent()).toEqual([["/api/bank-codes/play", { code: "K7M3QP", player: "u1.x" }]]);
    expect(useBankPlays.getState().counts).toEqual({ 開: 1, 關: 1 });
  });

  it("斷線不丟錯", async () => {
    putJoined(bank("a", 1));
    fetched.mockImplementation(() => Promise.reject(new TypeError("offline")));
    expect(() => countPlay("from-a")).not.toThrow();
    await Promise.resolve();
  });
});
