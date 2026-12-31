import { encodeFor } from "@/lib/share/units";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, POST } from "./route";

const getSession = vi.fn();
const syncLibrary = vi.fn();
const allowSync = vi.fn();
vi.mock("@/lib/auth", () => ({ auth: () => ({ api: { getSession: async (o: { returnHeaders?: boolean }) => (o.returnHeaders ? { response: await getSession(), headers: renewed } : getSession()) } }) }));
let renewed = new Headers();
const forgetShared = vi.fn();
const settleChanges = vi.fn();
const deleteUser = vi.fn();
const addMine = vi.fn();
vi.mock("@/lib/library/sharing", () => ({ syncPrefs: async (_: string, { theme, assist }: Record<string, unknown>) => ({ theme: theme ?? null, assist: assist ?? null }), forgetShared: (...a: unknown[]) => forgetShared(...a), settleChanges: (...a: unknown[]) => settleChanges(...a), readSharing: async () => ({ author: "", banks: {} }), deleteUser: (...a: unknown[]) => deleteUser(...a) }));
const dropDeleted = vi.fn();
vi.mock("@/lib/library/links", () => ({ readLinks: async () => ({}), dropDeleted: (_: unknown, ...a: unknown[]) => dropDeleted(...a) }));
vi.mock("@/lib/library/plays", () => ({ addMine: (...a: unknown[]) => addMine(...a) }));
vi.mock("@/lib/library/server", () => ({ syncLibrary: (...a: unknown[]) => syncLibrary(...a) }));
vi.mock("@/lib/short-link", () => ({ allowSync: (...a: unknown[]) => allowSync(...a) }));

const roster = { kind: "roster", id: "a", updatedAt: 1, data: { id: "a", title: "三年二班", names: ["王小明"], updatedAt: 1 } };
const lesson = (setup: string) => ({ kind: "lesson", id: "g", updatedAt: 1, data: { v: 1, id: "g", title: "三年二班抽籤", unit: "wheel", setup, bank: null, updatedAt: 1 } });
const post = (body: unknown) => POST(new Request("http://x/api/library", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));

beforeEach(() => {
  getSession.mockReset().mockResolvedValue({ user: { id: "u1", email: "a@x", name: "甲" } });
  settleChanges.mockReset().mockResolvedValue({ settled: { codes: ["K7M3QP"], listed: true }, dropped: ["from-a"] });
  forgetShared.mockReset();
  addMine.mockReset();
  syncLibrary.mockReset().mockImplementation(async (_id, _body, after) => {
    const again = await after();
    expect(forgetShared).not.toHaveBeenCalled(); // 還沒 commit
    return { items: again, cursor: 1, more: false, rejected: [] };
  });
  allowSync.mockReset().mockResolvedValue(true);
});

describe("DELETE /api/library", () => {
  const remove = async (body: unknown) => (await DELETE(new Request("http://x/api/library", { method: "DELETE", body: JSON.stringify(body) }))).status;
  beforeEach(() => void deleteUser.mockReset());
  it("畫面上那一位就是登入的人才刪", async () => {
    expect(await remove({ userId: "u1" })).toBe(200);
    expect(deleteUser).toHaveBeenCalledWith("u1");
  });
  it.each([
    ["另一個分頁換了帳號", 409, () => {}, { userId: "u2" }],
    ["沒說是誰", 409, () => {}, null],
    ["沒登入", 401, () => getSession.mockResolvedValue(null), { userId: "u1" }],
  ])("%s：%i，不刪", async (_, status, prepare, body) => {
    prepare();
    expect(await remove(body)).toBe(status);
    expect(deleteUser).not.toHaveBeenCalled();
  });
});

describe("POST /api/library", () => {
  it("登入快到期時，延長的 cookie 跟著回應送回去", async () => {
    renewed = new Headers([["set-cookie", "session=new; Max-Age=2592000"]]);
    const res = await post({ userId: "u1", cursor: 0, changes: [] });
    renewed = new Headers();
    expect(res.headers.getSetCookie()).toEqual(["session=new; Max-Age=2592000"]);
    expect((await post({ userId: "u1", cursor: 0, changes: [] })).headers.getSetCookie()).toEqual([]);
  });

  it("登入的人存自己的", async () => {
    const res = await post({ userId: "u1", cursor: 0, changes: [roster] });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ user: { id: "u1", image: null }, cursor: 1, sharing: { banks: {} } });
    expect(syncLibrary.mock.calls[0][0]).toBe("u1");
    expect(forgetShared).toHaveBeenCalledWith({ codes: ["K7M3QP"], listed: true });
  });

  it("同時算出能不能共享、收下這台的次數；下架的要送回去並說是下架", async () => {
    const plays = { device: "device-1", counts: { a: 1 } };
    const body = await (await post({ userId: "u1", cursor: 0, changes: [roster], plays })).json();
    expect(body).toMatchObject({ items: [{ kind: "bank", id: "from-a" }], takenDown: ["from-a"] });
    expect(addMine.mock.calls[0].slice(1)).toEqual(["u1", plays]);
  });

  it("只問現在是誰的那一次，不去讀整個帳號的教材", async () => {
    expect((await post({ userId: null, cursor: 0, changes: [] })).status).toBe(200);
    expect(syncLibrary).not.toHaveBeenCalled();
  });

  it("舊分頁拿著上一位的教材：回 409，一筆都不寫", async () => {
    expect((await post({ userId: "u0", cursor: 0, changes: [roster] })).status).toBe(409);
    expect(syncLibrary).not.toHaveBeenCalled();
  });

  it("課程要讀得出設定才收，有一堂讀不出來就整包不寫", async () => {
    const good = lesson(await encodeFor("wheel", { text: "王小明", removeOnPick: true }));
    expect((await post({ userId: "u1", cursor: 0, changes: [good] })).status).toBe(200);
    syncLibrary.mockClear();
    expect((await post({ userId: "u1", cursor: 0, changes: [roster, lesson("setup=AAAA")] })).status).toBe(400);
    expect(syncLibrary).not.toHaveBeenCalled();
  });

  it.each([
    ["沒登入", 401, () => getSession.mockResolvedValue(null), { userId: "u1", cursor: 0, changes: [] }],
    ["太頻繁", 429, () => allowSync.mockResolvedValue(false), { userId: "u1", cursor: 0, changes: [] }],
    ["沒說是誰的卻帶改動", 400, () => {}, { userId: null, cursor: 0, changes: [roster] }],
    ["不是 JSON", 400, () => {}, "{"],
    ["太大", 413, () => {}, "x".repeat(2_000_001)],
  ])("%s回 %i，不寫", async (_, status, prepare, body) => {
    prepare();
    expect((await post(body)).status).toBe(status);
    expect(syncLibrary).not.toHaveBeenCalled();
  });
});
