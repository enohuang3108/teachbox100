import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Changed, versions } from "@/scripts/review-banks.mjs";
import { report, searchPublic } from "./public-server";
import { deleteUser, readBank, readSharing, setAuthor, setOpen } from "./sharing";
import { bank, gone, hashOf, migrate, pg, q, query, reset, review, sync, T } from "./test-db";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => import("./test-db"));
vi.mock("@/lib/short-link", () => import("./cache-mock"));
vi.mock("next/cache", () => import("./cache-mock"));

beforeAll(migrate);
beforeEach(reset);

/** 作者 u1 的那一份，A、B 兩版題目不同 */
const version = (v: "A" | "B", at: number, more = {}) => bank("a", at, { title: "題庫", questions: [1, 2, 3, 4, 5].map((n) => q(`${v}${n}`)), ...more });
/** 別人的、題目跟 A 版相同，名稱不同 */
const twin = bank("twin", T, { title: "別人的名稱", questions: [5, 4, 3, 2, 1].map((n) => ({ ...q(`A${n}`), id: `t${n}` })) });
let code = "";
let A = "";
const hide = async (...who: string[]) => {
  for (const u of who.length ? who : ["u2", "u3", "u4"]) await report(u, code, "copyright");
};
const status = async (user = "u1", id = "a") => {
  const share = (await readSharing(user)).banks[id];
  return share.open ? "共享中" : share.reason;
};
const listed = async () => (await searchPublic({ query: "", grade: null, subject: null, after: null, sort: "new" })).banks.map((b) => b.title).sort();
const approvals = async () => (await pg.query("select 1 from approved_banks")).rows.length;
const pending = async () => ((await versions(query)) as { hash: string; state: string; gone: boolean; reasons: string[] }[]).map(({ hash, state, gone: past, reasons }) => ({ hash, state, gone: past, reasons }));

beforeEach(async () => {
  await sync("u1", [version("A", T)]);
  code = (await readSharing("u1")).banks.a.code;
  A = await hashOf(code);
});

describe("指令只對看過的那個雜湊生效", () => {
  it.each(["restore", "remove"] as const)("看過 A 之後作者改成 B，%s A 會停下來說內容改過，什麼都沒變", async (action) => {
    await hide();
    await sync("u1", [version("B", T + 1)]);
    await expect(review(action, A)).rejects.toThrow(Changed);
    expect(await status()).toBe("hidden");
    expect(await approvals()).toBe(0);
    // 改掉的那一版還在待審清單，新的一版也要看
    expect(await pending()).toMatchObject([{ hash: await hashOf(code), state: "hidden", gone: false }, { hash: A, state: "hidden", gone: true }]);
  });

  it.each([
    ["作者名稱", () => setAuthor("u1", "改過的名字")],
    ["題庫名稱", () => sync("u1", [version("A", T + 1, { title: "改名" })])],
    ["解析", () => sync("u1", [version("A", T + 1, { questions: [1, 2, 3, 4, 5].map((n) => ({ ...q(`A${n}`), explanation: "新的解析" })) })])],
    ["年級", () => sync("u1", [version("A", T + 1, { grade: 3 })])],
    ["科目", () => sync("u1", [version("A", T + 1, { subject: "自然" })])],
  ])("改%s就是新的一版", async (_, edit) => {
    await hide();
    await edit();
    expect(await hashOf(code)).not.toBe(A);
    await expect(review("restore", A)).rejects.toThrow(Changed);
  });

  it("只改自己看得到的（停用紀錄、時間）不算新的一版", async () => {
    await sync("u1", [version("A", T + 1)]);
    expect(await hashOf(code)).toBe(A);
  });

  it("確定要處理改掉的舊版本：只動那一版，現在這版照樣等審", async () => {
    await hide();
    await sync("u1", [version("B", T + 1)]);
    await review("remove", A, { old: true });
    expect(await status()).toBe("hidden");
    await sync("u1", [version("A", T + 2)]);
    expect(await status()).toBe("removed");
  });
});

describe("恢復", () => {
  it("放行的那一版馬上恢復；再被檢舉記得下來，但不會自動隱藏", async () => {
    await hide();
    await review("restore", A);
    expect(await status()).toBe("共享中");
    await hide();
    expect(await listed()).toEqual(["題庫"]);
    expect(await pending()).toEqual([{ hash: A, state: null, gone: false, reasons: ["copyright", "copyright", "copyright"] }]);
  });

  it("放行的檢舉不算到新的一版；新的一版重新數", async () => {
    await hide();
    await review("restore", A);
    await hide("u2", "u3");
    await sync("u1", [version("B", T + 1)]);
    await hide("u4");
    expect(await status()).toBe("共享中");
    await hide("u2", "u3");
    expect(await status()).toBe("hidden");
  });

  it("別的版本、別人題庫的紀錄都不動", async () => {
    await hide("u2", "u3");
    await sync("u1", [version("B", T + 1)]);
    await hide("u4");
    const B = await hashOf(code);
    await review("restore", B);
    expect(await status()).toBe("共享中");
    // A 還沒看過，改回去就還是隱藏
    await sync("u1", [version("A", T + 2)]);
    expect(await status()).toBe("hidden");
    // 別人題目相同的那份另外有自己的紀錄
    await sync("u5", [twin]);
    expect(await status("u5", "twin")).toBe("hidden");
  });
});

describe("下架", () => {
  it("題目相同的別人那份只隱藏、列出來等審，不直接下架；加入的人也不移除", async () => {
    await sync("u5", [twin]);
    const other = (await readSharing("u5")).banks.twin.code;
    const { others } = await review("remove", A);
    expect(others).toEqual([await hashOf(other)]);
    expect([await status(), await status("u5", "twin")]).toEqual(["removed", "hidden"]);
    expect([await readBank(code), await readBank(other)]).toEqual(["removed", "closed"]);
    expect(await listed()).toEqual([]);
    // 看過說可以，就只放行那一份
    await review("restore", others![0]);
    expect([await status(), await status("u5", "twin")]).toEqual(["removed", "共享中"]);
  });

  it("別人題目相同、已經放行過的，不受影響", async () => {
    await sync("u5", [twin]);
    const other = (await readSharing("u5")).banks.twin.code;
    for (const u of ["u2", "u3", "u4"]) await report(u, other, "wrong");
    await review("restore", await hashOf(other));
    expect((await review("remove", A)).others).toEqual([]);
    expect(await status("u5", "twin")).toBe("共享中");
    expect(await approvals()).toBe(1);
  });

  it("先放行後下架：下架優先，放行失效；同步、按開關都蓋不回來", async () => {
    await hide();
    await review("restore", A);
    await review("remove", A);
    expect(await approvals()).toBe(0);
    await setOpen("u1", "a", true);
    await sync("u1", [version("A", T + 1)]);
    expect(await status()).toBe("removed");
    // 就算放行紀錄又冒出來也一樣
    await pg.exec("insert into approved_banks (seen) select seen from bank_shares");
    await sync("u1", [version("A", T + 2)]);
    expect(await status()).toBe("removed");
    expect(await readBank(code)).toBe("removed");
  });

  it("下架後改成 B 要再審；放行 B 之後改回 A 還是下架", async () => {
    await review("remove", A);
    await sync("u1", [version("B", T + 1)]);
    expect(await status()).toBe("hidden");
    expect(await readBank(code)).toBe("removed"); // 加入的人手上是 A，照樣要移除
    await review("restore", await hashOf(code));
    expect(await status()).not.toBe("removed");
    await sync("u1");
    expect(await status()).toBe("共享中");
    expect(await readBank(code)).toMatchObject({ title: "題庫" });
    await sync("u1", [version("A", T + 2)]);
    expect(await status()).toBe("removed");
    expect(await readBank(code)).toBe("removed");
  });
});

describe("題庫或帳號刪掉之後", () => {
  it("放行跟著版本走：同一版重建照樣有效，但擋不住之後的下架", async () => {
    await hide();
    await review("restore", A);
    await sync("u1", [gone("a", T + 1)]);
    expect(await approvals()).toBe(1);
    await review("remove", A); // 題庫不在了，用存下來的雜湊
    expect(await approvals()).toBe(0);
    await sync("u1", [version("A", T + 2)]);
    expect(await status()).toBe("removed");
  });

  it("刪帳號後待審的還在，只剩雜湊；可以下架，換帳號重建同一版也認得", async () => {
    await hide();
    await deleteUser("u1");
    expect(await pending()).toEqual([{ hash: A, state: "hidden", gone: true, reasons: [] }]);
    await review("remove", A);
    await sync("u5", [version("A", T)]);
    expect(await status("u5")).toBe("removed");
  });
});

it("雜湊要完整、要存在", async () => {
  await expect(review("remove", A.slice(0, 12))).rejects.toThrow("64 碼");
  await expect(review("remove", "0".repeat(64))).rejects.toThrow("找不到");
});
