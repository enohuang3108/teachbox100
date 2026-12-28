import { beforeEach, describe, expect, it } from "vitest";
import { makeBackup, mergeById, parseBackup, restoreBackup } from "./backup";
import { useQuestionLibrary } from "./questions/library";
import { rosterError, useRosterLibrary } from "./rosters/library";

const roster = (id: string, title: string, updatedAt: number, names = ["小明"]) => ({ id, title, names, updatedAt });

describe("備份檔", () => {
  beforeEach(() => {
    useRosterLibrary.setState({ rosters: [] });
    useQuestionLibrary.setState({ banks: [] });
  });

  it("匯出再匯入到空的裝置，名單與題庫都一樣", () => {
    useRosterLibrary.getState().saveRoster({ title: "三年二班", names: ["小明", "小明"] });
    useQuestionLibrary.getState().saveBank({ title: "自然", questions: [{ id: "a", type: "choice", text: "題", options: ["甲", "乙"], answer: "甲" }], off: [] });
    const before = makeBackup();
    const file = JSON.stringify(before);
    useRosterLibrary.setState({ rosters: [] });
    useQuestionLibrary.setState({ banks: [] });
    restoreBackup(parseBackup(file)!);
    expect(makeBackup()).toEqual(before);
  });

  it("同一份留比較新的，同名不同份改名，原本的不刪", () => {
    const mine = [roster("1", "三年二班", 10), roster("2", "合唱團", 10)];
    expect(mergeById(mine, [roster("1", "三年二班", 5), roster("2", "合唱團", 20, ["新"]), roster("3", "三年二班", 1)])).toEqual([
      roster("1", "三年二班", 10),
      roster("2", "合唱團", 20, ["新"]),
      roster("3", "三年二班（備份）", 1),
    ]);
  });

  it("不是備份檔、少欄位、答案不在選項裡都整份不收", () => {
    const base = { app: "teachbox100", version: 1, rosters: [], banks: [] };
    expect(parseBackup("不是 JSON")).toBeNull();
    expect(parseBackup("[]")).toBeNull();
    expect(parseBackup(JSON.stringify({ ...base, version: 2 }))).toBeNull();
    expect(parseBackup(JSON.stringify({ ...base, rosters: [{ id: "1", title: "班", names: "小明", updatedAt: 1 }] }))).toBeNull();
    const bank = { id: "b", title: "庫", off: [], updatedAt: 1, questions: [{ id: "q", type: "choice", text: "題", options: ["甲"], answer: "乙" }] };
    expect(parseBackup(JSON.stringify({ ...base, banks: [bank] }))).toBeNull();
    expect(parseBackup(JSON.stringify(base))).toEqual(base);
  });

  it("名單存之前擋：沒名稱、重複名稱、沒人、太多人、名字太長", () => {
    expect(rosterError({ title: " ", names: ["a"] })).toContain("名稱");
    expect(rosterError({ title: "甲班", names: ["a"] }, ["甲班"])).toContain("甲班");
    expect(rosterError({ title: "甲班", names: [] })).toContain("至少");
    expect(rosterError({ title: "甲班", names: Array(61).fill("a") })).toContain("61");
    expect(rosterError({ title: "甲班", names: ["字".repeat(21)] })).toContain("20");
    expect(rosterError({ title: "甲班", names: ["a"] })).toBeNull();
  });
});
