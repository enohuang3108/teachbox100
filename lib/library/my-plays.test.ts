import { beforeEach, expect, it, vi } from "vitest";
import { landed, notePlay, resetPlays, takePlays, useBankPlays } from "./my-plays";

const shown = (id: string) => (useBankPlays.getState().counts[id] ?? 0) + (useBankPlays.getState().others[id] ?? 0);
const MINUTE = 60_000;
beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  resetPlays();
});

it("幾分鐘內重複開始只算一次，時鐘往回調也不會卡住", () => {
  expect([0, 1, 4, 6].map((m) => notePlay("a", 1e12 + m * MINUTE))).toEqual([true, false, false, true]);
  expect(notePlay("a", 1e11)).toBe(true);
});

it("同步之後加上別台的；等回應時又玩的不會不見，下一次送累計數", () => {
  notePlay("a", 1e12);
  const sent = takePlays(["a"])!;
  notePlay("a", 1e12 + 10 * MINUTE);
  landed(sent, { a: 1 + 4 }); // 別台 4 次
  expect(shown("a")).toBe(6);
  expect(takePlays(["a"])!.counts).toEqual({ a: 2 });
  // 沒帶次數的那一次同步也會更新別台的
  landed(undefined, { a: 1 + 7 });
  expect(shown("a")).toBe(9);
});

it("沒玩過、或題庫已經不在的不送", () => {
  expect(takePlays(["a"])).toBeUndefined();
  notePlay("a", 1e12);
  expect(takePlays(["b"])).toBeUndefined();
});

it("登出再登入是新的裝置代號：舊的那台已經算進帳號了", () => {
  notePlay("a", 1e12);
  const { device } = takePlays(["a"])!;
  resetPlays({ a: 1 });
  expect(takePlays(["a"])).toMatchObject({ counts: { a: 1 } });
  expect(takePlays(["a"])!.device).not.toBe(device);
});

it("玩過超過 50 份：一次只送 50 份，還沒送過的先送，送過的記得住", () => {
  const ids = Array.from({ length: 55 }, (_, i) => `b${i}`);
  ids.forEach((id) => notePlay(id, 1e12));
  const first = takePlays(ids)!;
  expect(Object.keys(first.counts)).toHaveLength(50);
  landed(first, first.counts);
  const second = takePlays(ids)!;
  expect(Object.keys(second.counts).slice(0, 5)).toEqual(["b50", "b51", "b52", "b53", "b54"]);
  landed(second, { ...first.counts, ...second.counts });
  expect(ids.map(shown)).toEqual(Array(55).fill(1));
});
