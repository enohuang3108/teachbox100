import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { putJoined, useQuestionLibrary } from "@/lib/questions/library";
import { refreshJoined } from "./follow";

const bank = (id: string, version: number, title = id) => ({ id: `from-${id}`, code: "K7M3QP", author: "阿明老師", version, title, questions: [{ id: "q", type: "boolean" as const, text: "題目", answer: "是" }] });
const titles = () => useQuestionLibrary.getState().banks.map((b) => b.title);
const answer = (json: object) => new Response(JSON.stringify(json));
const fetched = vi.fn();
beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("fetch", fetched.mockReset());
  useQuestionLibrary.setState({ banks: [] });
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
