import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const getSession = vi.fn();
const syncLibrary = vi.fn();
const allowSync = vi.fn();
vi.mock("@/lib/auth", () => ({ auth: () => ({ api: { getSession } }) }));
const banksChanged = vi.fn();
vi.mock("@/lib/library/sharing", () => ({ banksChanged: (...a: unknown[]) => banksChanged(...a), readSharing: async () => ({ author: "", banks: {} }), deleteUser: vi.fn() }));
vi.mock("@/lib/library/server", () => ({ syncLibrary: (...a: unknown[]) => syncLibrary(...a) }));
vi.mock("@/lib/short-link", () => ({ allowSync: (...a: unknown[]) => allowSync(...a) }));

const roster = { kind: "roster", id: "a", updatedAt: 1, data: { id: "a", title: "三年二班", names: ["王小明"], updatedAt: 1 } };
const post = (body: unknown) => POST(new Request("http://x/api/library", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));

beforeEach(() => {
  getSession.mockReset().mockResolvedValue({ user: { id: "u1", email: "a@x", name: "甲" } });
  syncLibrary.mockReset().mockResolvedValue({ items: [], cursor: 1, more: false, rejected: [] });
  allowSync.mockReset().mockResolvedValue(true);
});

describe("POST /api/library", () => {
  it("登入的人存自己的", async () => {
    const res = await post({ userId: "u1", cursor: 0, changes: [roster] });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ user: { id: "u1", image: null }, cursor: 1, sharing: { banks: {} } });
    expect(syncLibrary.mock.calls[0][0]).toBe("u1");
    // 存好才清快取：先清的話，別人可能把舊的又存回去
    expect(syncLibrary.mock.invocationCallOrder[0]).toBeLessThan(banksChanged.mock.invocationCallOrder[0]);
  });

  it("舊分頁拿著上一位的教材：回 409，一筆都不寫", async () => {
    expect((await post({ userId: "u0", cursor: 0, changes: [roster] })).status).toBe(409);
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
