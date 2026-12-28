import { describe, expect, it } from "vitest";
import type { Change } from "./items";
import { useQuestionLibrary } from "@/lib/questions/library";
import { useRosterLibrary } from "@/lib/rosters/library";
import { batches, local, merge, pending } from "./sync";

const item = (id: string, updatedAt: number, name = "甲") => ({ id, title: id, names: [name], updatedAt });
const change = (id: string, updatedAt: number, name = "甲"): Change => ({ kind: "roster", id, updatedAt, data: item(id, updatedAt, name) });

describe("這台有哪些改動要送", () => {
  it("新的、改過的、親手刪掉的才送", () => {
    const items = [change("沒動", 1), change("改過", 5), change("新的", 3)];
    const known = { "roster:沒動": 1, "roster:改過": 2, "roster:刪掉": 1 };
    expect(pending(items, known, { "roster:刪掉": 9 })).toEqual([change("改過", 5), change("新的", 3), { kind: "roster", id: "刪掉", updatedAt: 9, data: null }]);
  });

  it("東西不見了但不是老師刪的，不會叫雲端刪", () => {
    expect(pending([], { "roster:a": 1, "bank:b": 1 }, {})).toEqual([]);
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

it("名單比題庫先送：分包時伺服器才認得出題庫裡的學生姓名", () => {
  useQuestionLibrary.setState({ banks: [{ id: "b", title: "b", questions: [], off: [], updatedAt: 1 }] });
  useRosterLibrary.setState({ rosters: [item("r", 1)] });
  expect(local().map((c) => c.kind)).toEqual(["roster", "bank"]);
});
