import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Changed, versions } from "./review.mjs";
import { report, searchPublic } from "./public-server";
import { deleteUser, readBank, readSharing, setAuthor, setLevel } from "./sharing";
import { auto, bank, gone, hashOf, migrate, pg, q, query, reset, review, roster, sync, T } from "./test-db";

// 編號對照 docs/shared-bank-review.md 的狀態表
vi.mock("./tell-admin", () => ({ tellAdmin: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => import("./test-db"));
vi.mock("@/lib/short-link", () => import("./cache-mock"));
vi.mock("next/cache", () => import("./cache-mock"));

let at = T;
/** 作者 u1 那一份的 A、B、C 版：題目不同 */
const save = (v: string, more = {}, user = "u1", id = "a") => sync(user, [bank(id, ++at, { title: "題庫", questions: [1, 2, 3, 4, 5].map((n) => q(`${v}${n}`)), ...more })]);
/** u5 的另一份：題目跟 A 版相同，名稱不同 */
const twin = () => save("A", { title: "別人的名稱" }, "u5", "twin");
let code = "";
let A = "";
const codeOf = async (user: string, id: string) => (await readSharing(user)).banks[id].code;
const now = () => hashOf(code);
const three = async (c = code) => {
  for (const who of ["u2", "u3", "u4"]) await report(who, c, "copyright", "照抄課本的");
};
const pause = async () => review("hide", await now());
const status = async (user = "u1", id = "a") => {
  const share = (await readSharing(user)).banks[id];
  return share.open ? "共享中" : ({ hidden: "已隱藏", removed: "已下架" } as Record<string, string>)[share.reason!] ?? "只有自己";
};
const joined = async (c = code) => {
  const got = await readBank(c);
  return typeof got === "string" ? got : "跟著更新";
};
type Version = { hash: string; state: string | null; gone: boolean; payload: unknown; name: string | null; reasons: string[] };
const list = async () => (await versions(query)) as Version[];

/** 從共享中的 A 版走到要測的狀態 */
const TO = {
  只有自己: () => setLevel("u1", "a", "private"),
  共享中: async () => {},
  已隱藏: () => pause(),
  已下架: () => review("remove", A),
};
type State = keyof typeof TO;

beforeAll(migrate);
beforeEach(async () => {
  await reset();
  auto.publish = true;
  at = T;
  await save("A");
  code = await codeOf("u1", "a");
  A = await now();
});

const toggle = async () => {
  await setLevel("u1", "a", "private");
  await setLevel("u1", "a", "public");
};
const old = { old: true };

describe.each<[string, State, () => Promise<unknown>, string]>([
  ["A1 改內容", "只有自己", () => save("B"), "只有自己"],
  ["A2 改內容", "共享中", () => save("B"), "共享中"],
  ["A3 改內容", "已隱藏", () => save("B"), "已隱藏"],
  ["A4 改內容", "已下架", () => save("B"), "已隱藏"],
  ["B1 打開", "只有自己", () => setLevel("u1", "a", "public"), "共享中"],
  ["B2 關掉", "共享中", () => setLevel("u1", "a", "private"), "只有自己"],
  ["B3 關掉再打開", "已隱藏", toggle, "已隱藏"],
  ["B4 關掉再打開", "已下架", toggle, "已下架"],
  ["C1 檢舉", "只有自己", () => three(), "只有自己"],
  ["C2 檢舉", "共享中", () => three(), "共享中"],
  ["C3 檢舉", "已隱藏", () => three(), "已隱藏"],
  ["C4 檢舉", "已下架", () => three(), "已下架"],
  ["L1 先停用這一版", "只有自己", () => pause(), "已隱藏"],
  ["L2 先停用這一版", "共享中", () => pause(), "已隱藏"],
  ["L3 先停用這一版", "已隱藏", () => pause(), "已隱藏"],
  ["L4 先停用這一版", "已下架", () => pause(), "已下架"],
  ["D1 放行這一版", "只有自己", async () => review("restore", await now()), "只有自己"],
  ["D2 放行這一版", "共享中", async () => review("restore", await now()), "共享中"],
  ["D3 放行這一版", "已隱藏", async () => review("restore", await now()), "共享中"],
  ["D4 放行這一版", "已下架", async () => review("restore", await now()), "共享中"],
  ["F1 下架這一版", "只有自己", async () => review("remove", await now()), "已下架"],
  ["F2 下架這一版", "共享中", async () => review("remove", await now()), "已下架"],
  ["F3 下架這一版", "已隱藏", async () => review("remove", await now()), "已下架"],
  ["F4 下架這一版", "已下架", async () => review("remove", await now()), "已下架"],
])("%s", (_, from, act, to) => {
  it(`${from} → ${to}；再同步一次結果一樣`, async () => {
    await TO[from]();
    expect(await status()).toBe(from);
    await act();
    expect(await status()).toBe(to);
    await sync("u1", [roster(["不相干的人"], ++at)]); // 全部重新判斷
    expect(await status()).toBe(to);
    // 找得到、讀得到的只有共享中
    expect((await searchPublic({ query: "", grade: null, subject: null, official: false, after: null, sort: "new" })).banks).toHaveLength(to === "共享中" ? 1 : 0);
    expect((await joined()) === "跟著更新").toBe(to === "共享中");
  });
});

describe("改掉的舊版本", () => {
  it("K1 看過 A 之後作者改成 B：放行與下架都停下來，什麼都沒變；不管改的是哪一項", async () => {
    await pause();
    const edits = [() => save("B"), () => save("A", { title: "改名" }), () => save("A", { grade: 3 }), () => save("A", { subject: "自然" }), () => save("A", { questions: [1, 2, 3, 4, 5].map((n) => ({ ...q(`A${n}`), explanation: "新的" })) }), () => setAuthor("u1", "改過的名字")];
    for (const edit of edits) {
      await edit();
      expect(await now()).not.toBe(A);
      for (const action of ["restore", "remove", "hide"] as const) await expect(review(action, A)).rejects.toThrow(Changed);
      expect(await status()).toBe("已隱藏");
      if (edit !== edits.at(-1)) await save("A");
    }
    expect((await pg.query("select 1 from reviewed_versions")).rows).toHaveLength(0);
  });

  it("沒改到別人看得到的，還是同一版", async () => {
    await save("A");
    expect(await now()).toBe(A);
  });

  it("E2 G2 共享中：放行舊版不變；下架舊版，現在這一版要審", async () => {
    for (const who of ["u2", "u3"]) await report(who, code, "wrong", "答案錯了很多題");
    await save("B");
    await review("restore", A, old);
    expect(await status()).toBe("共享中");
    await review("remove", A, old);
    expect(await status()).toBe("已隱藏");
    expect((await list()).map((v) => v.hash)).toEqual([await now()]);
  });

  it("E3 G3 已隱藏：隱藏 A → 改成 B → 放行或下架 A → 同步，B 還是隱藏", async () => {
    await pause();
    await save("B");
    await review("restore", A, old);
    await save("B");
    expect(await status()).toBe("已隱藏");
    await review("remove", A, old);
    await save("B");
    expect(await status()).toBe("已隱藏");
    // 審過現在這一版才放出來；改回 A 是下架
    await review("restore", await now());
    expect(await status()).toBe("共享中");
    await save("A");
    expect(await status()).toBe("已下架");
  });

  it("E3 隱藏期間關起來再改，也要審過現在這一版", async () => {
    await pause();
    await setLevel("u1", "a", "private");
    await save("B");
    await review("restore", A, old);
    await setLevel("u1", "a", "public");
    expect(await status()).toBe("已隱藏");
  });

  it("E4 G4 已下架：處理別的舊版本都不變", async () => {
    await pause();
    await save("B");
    await review("remove", await now());
    await review("restore", A, old);
    expect(await status()).toBe("已下架");
    await review("remove", A, old);
    expect(await status()).toBe("已下架");
  });
});

describe("檢舉", () => {
  it("C2 檢舉再多次也不會自動停用；放行過的照樣記下來，改了內容就算新的一版", async () => {
    await three();
    expect(await status()).toBe("共享中");
    expect(await list()).toMatchObject([{ hash: A, state: null, reasons: ["copyright", "copyright", "copyright"], notes: ["照抄課本的", "照抄課本的", "照抄課本的"] }]);
    await review("restore", A); // 處理完了
    expect(await list()).toEqual([]);
    await three();
    expect(await list()).toMatchObject([{ hash: A, reasons: ["copyright", "copyright", "copyright"] }]);
    // 改一個字躲不掉：列的是現在這一版，看過就算處理完
    await save("B");
    await report("u2", code, "unfit", "內容不適合");
    expect(await list()).toMatchObject([{ hash: await now(), edited: true, reasons: ["copyright", "copyright", "copyright", "unfit"] }]);
    await review("restore", await now());
    expect(await list()).toEqual([]);
    expect(await status()).toBe("共享中");
  });

  it("A2 改乾淨讓管理者放行，再改回被檢舉的那一版：先停用等管理者看；改成別的不受影響", async () => {
    await three();
    await save("B");
    await review("restore", await now());
    await save("C");
    expect(await status()).toBe("共享中");
    await save("A");
    expect(await now()).toBe(A);
    expect(await status()).toBe("已隱藏");
    expect((await list()).map((v) => v.hash)).toEqual([A]);
    await review("restore", A);
    expect(await status()).toBe("共享中");
  });

  it("L2 放行過的也能再停用；停用時加入的人留著，之後放行就恢復", async () => {
    await review("restore", A);
    await pause();
    expect(await status()).toBe("已隱藏");
    expect(await joined()).toBe("closed"); // 不是 removed：對方手上那份不移除
    await review("restore", A);
    expect(await status()).toBe("共享中");
  });
});

describe("題目相同的別人那份", () => {
  it("B1 沒有要公開的不受影響，要公開時才隱藏", async () => {
    await twin();
    await setLevel("u5", "twin", "private");
    await pause();
    expect(await status("u5", "twin")).toBe("只有自己");
    await setLevel("u5", "twin", "public");
    expect(await status("u5", "twin")).toBe("已隱藏");
  });

  it("抄別人的題目再弄到自己被停用，不會連累對方：改回被檢舉的版本、停用中改成對方的題目，都一樣", async () => {
    await twin(); // u5 是原作者，u1 抄他的
    const other = await codeOf("u5", "twin");
    const fine = async () => {
      await sync("u5", [roster(["不相干的人"], ++at)]);
      expect(await status("u5", "twin")).toBe("共享中");
      expect(await joined(other)).toBe("跟著更新");
    };
    await three();
    await save("B");
    await review("restore", await now());
    await save("A");
    expect(await status()).toBe("已隱藏");
    await fine();
    await save("C");
    await pause();
    await save("A", { title: "又改名" });
    expect(await status()).toBe("已隱藏");
    await fine();
    // 管理者看過、決定下架，才連帶題目相同的
    await review("remove", await now());
    expect(await status("u5", "twin")).toBe("已隱藏");
  });

  it("G2 自動停用後作者改掉或刪掉：下架那一版，題目相同的別份照樣連帶停用", async () => {
    await twin();
    await pause();
    await review("restore", await hashOf(await codeOf("u5", "twin"))); // 只為了讓 u5 先不受影響
    await save("D"); // 停用中改的：自動標記
    const D = await now();
    await sync("u1", [gone("a", ++at)]);
    await sync("u6", [bank("copy", ++at, { title: "別人", questions: [1, 2, 3, 4, 5].map((n) => q(`D${n}`)) })]);
    expect(await status("u6", "copy")).toBe("共享中");
    await review("remove", D, old);
    expect(await status("u6", "copy")).toBe("已隱藏");
  });

  it("F2 下架時別人那份只隱藏、列出來等審，加入的人不移除；審過就只放那一份", async () => {
    await twin();
    const other = await codeOf("u5", "twin");
    const { others } = await review("remove", A);
    expect(others).toEqual([await hashOf(other)]);
    expect([await status(), await status("u5", "twin")]).toEqual(["已下架", "已隱藏"]);
    expect([await joined(), await joined(other)]).toEqual(["removed", "closed"]);
    await review("restore", others![0]);
    expect([await status(), await status("u5", "twin")]).toEqual(["已下架", "共享中"]);
  });

  it("F2 別人那份放行過就不受影響", async () => {
    await twin();
    await review("restore", await hashOf(await codeOf("u5", "twin")));
    expect((await review("remove", A)).others).toEqual([]);
    expect(await status("u5", "twin")).toBe("共享中");
  });
});

it("下架跟這個雜湊有關的每一份：現在正是、曾經是又改掉、刪掉了只剩檢舉；加入的人都收到下架", async () => {
  // u5 曾經是同一版、被檢舉過、又改掉；u6 同一版、被檢舉過、刪掉了
  for (const user of ["u5", "u6"]) {
    await save("A", {}, user);
    expect(await hashOf(await codeOf(user, "a"))).toBe(A);
    await report("u2", await codeOf(user, "a"), "copyright", "照抄課本的");
  }
  const [changed, deleted] = [await codeOf("u5", "a"), await codeOf("u6", "a")];
  await save("B", {}, "u5");
  await sync("u6", [gone("a", ++at)]);
  for (const c of [code, changed]) expect(await joined(c)).toBe("跟著更新"); // 先進快取
  const { changed: ids } = await review("remove", A);
  expect(ids).toHaveLength(3);
  expect([await joined(), await joined(changed), await joined(deleted)]).toEqual(["removed", "removed", "removed"]);
  expect([await status(), await status("u5")]).toEqual(["已下架", "已隱藏"]);
});

describe("刪掉之後", () => {
  it.each<[string, State, string, string]>([
    ["H1 I1", "只有自己", "只有自己", "共享中"],
    ["H2 I2", "共享中", "共享中", "共享中"],
    ["H3 I3", "已隱藏", "已隱藏", "已隱藏"],
    ["H4 I4", "已下架", "已下架", "已隱藏"],
  ])("%s %s：刪題庫重建是%s，刪帳號後別人放同樣的題目是%s", async (_, from, again, other) => {
    await TO[from]();
    await sync("u1", [gone("a", ++at)]);
    await save("A");
    expect(await status()).toBe(again);
    await deleteUser("u1");
    await twin();
    expect(await status("u5", "twin")).toBe(other);
    await save("A", {}, "u6");
    expect(await status("u6")).toBe(from === "已下架" ? "已下架" : other); // 連名稱都一樣
  });

  it("待審的只剩雜湊還是可以處理；先放行、刪題庫、再下架，也蓋得過去", async () => {
    await pause();
    await review("restore", A);
    await sync("u1", [gone("a", ++at)]);
    await review("remove", A);
    await save("A");
    expect(await status()).toBe("已下架");
    await deleteUser("u1");
    expect(await joined()).toBe("removed");
  });
});

it("J1 J2 J3 J4 加入的人", async () => {
  expect(await joined()).toBe("跟著更新");
  await pause();
  expect(await joined()).toBe("closed");
  await review("remove", A);
  expect(await joined()).toBe("removed");
  await save("B"); // 手上是 A，改掉也要移除
  expect(await joined()).toBe("removed");
  await review("restore", await now());
  expect(await joined()).toBe("跟著更新");
});

it.each([
  ["設成只有自己", () => setLevel("u1", "a", "private")],
  ["刪除題庫", () => sync("u1", [gone("a", ++at)])],
  ["刪除帳號", () => deleteUser("u1")],
])("J5 放行 B → 改成 A 被下架 → 改回 B 再%s：手上是 A 的人照樣要移除", async (_, act) => {
  await save("B");
  await review("restore", await now());
  await save("A");
  await review("remove", A);
  await save("B");
  expect(await status()).toBe("共享中");
  expect(await joined()).toBe("跟著更新"); // B 會取代手上的 A
  await act();
  expect(await joined()).toBe("removed");
});

describe("管理者看得到什麼", () => {
  const shown = async () => (await list()).map((v) => [v.state, v.payload !== null, v.name]);

  it("公開過的看得到內容", async () => {
    await pause();
    expect(await shown()).toEqual([["hidden", true, null]]);
    await review("remove", A);
    expect((await shown())[0].slice(0, 2)).toEqual(["removed", true]);
  });

  it("設成只有自己的，只有雜湊與狀態；只給連結的不能檢舉，也看不到內容", async () => {
    await pause();
    await setLevel("u1", "a", "private");
    expect(await shown()).toEqual([["hidden", false, null]]);
    await save("A", {}, "u6", "朋友用的");
    await setLevel("u6", "朋友用的", "link");
    expect(await report("u2", await codeOf("u6", "朋友用的"), "copyright", "")).toBe("missing");
    expect((await list()).every((v) => v.payload === null)).toBe(true);
  });

  it("從來沒公開、只是題目跟擋下的一樣，連列都不列", async () => {
    await twin();
    await setLevel("u5", "twin", "private");
    await pause();
    expect((await list()).map((v) => v.hash)).toEqual([A]);
  });
});

it("雜湊要完整、要存在", async () => {
  await expect(review("remove", A.slice(0, 12))).rejects.toThrow("64 碼");
  await expect(review("remove", "0".repeat(64))).rejects.toThrow("找不到");
});
