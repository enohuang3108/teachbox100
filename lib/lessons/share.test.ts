import { describe, expect, it } from "vitest";
import { freeTitle, sameContent, type Lesson } from "./library";

const lesson = (id: string, title: string, setup = "s1", bank: Lesson["bank"] = null): Lesson => ({ v: 1, id, title, unit: "wheel", setup, bank, updatedAt: 1 });
const now = new Date(2026, 11, 29);

describe("登入後從遊戲設定分享", () => {
  it("設定與題庫都一樣就用原本那一堂，先挑剛打開的", () => {
    const lessons = [lesson("a", "甲"), lesson("b", "乙"), lesson("c", "丙", "s1", { id: "k", title: "題庫" })];
    const draft = { title: "", unit: "wheel", setup: "s1", bank: null };
    expect(sameContent(lessons, draft)?.id).toBe("a");
    expect(sameContent(lessons, draft, "b")?.id).toBe("b");
    expect(sameContent(lessons, { ...draft, bank: { id: "k", title: "改過名" } })?.id).toBe("c");
    expect(sameContent(lessons, { ...draft, setup: "s2" })).toBeUndefined();
  });
  it("自動取的名字不跟同單元的課撞名", () => {
    expect(freeTitle([], "wheel", "抽籤轉盤", now)).toBe("抽籤轉盤 12/29");
    expect(freeTitle([lesson("a", "抽籤轉盤 12/29"), lesson("b", "抽籤轉盤 12/29（2）")], "wheel", "抽籤轉盤", now)).toBe("抽籤轉盤 12/29（3）");
  });
});
