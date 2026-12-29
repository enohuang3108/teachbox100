import { randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { joinedId } from "@/lib/library/joined-id";
import { playerPass } from "@/lib/library/plays";
import { POST } from "./route";

const isShared = vi.fn();
const seen = new Set<string>();
const addPlay = vi.fn();
const allowPlay = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({}));
vi.mock("@/lib/library/sharing", () => ({ isShared: (...a: unknown[]) => isShared(...a) }));
vi.mock("@/lib/short-link", () => ({
  clientKey: (ip: string) => ip,
  firstPlay: async (source: string, id: string) => !seen.has(source + id) && !!seen.add(source + id),
  allowPlay: (...a: unknown[]) => allowPlay(...a),
  addPlay: (...a: unknown[]) => addPlay(...a),
}));
const CODE = "K7M3QP";
const post = async (body: unknown, ip = "1.2.3.4") => (await POST(new Request("http://x", { method: "POST", headers: { "x-forwarded-for": ip }, body: JSON.stringify(body) }))).status;

beforeEach(() => {
  vi.stubEnv("DATA_KEY", randomBytes(32).toString("base64"));
  seen.clear();
  addPlay.mockReset();
  isShared.mockReset().mockResolvedValue(true);
  allowPlay.mockReset().mockResolvedValue(true);
});

describe("POST /api/bank-codes/play", () => {
  it("加入的人玩一局算一局，短時間重複只算一次；記的是不透明的 id，不是代碼", async () => {
    const id = joinedId(CODE);
    for (let i = 0; i < 3; i++) expect(await post({ id, code: CODE })).toBe(204);
    expect(addPlay.mock.calls).toEqual([[id]]);
    await post({ id, code: CODE }, "5.6.7.8");
    expect(addPlay).toHaveBeenCalledTimes(2);
  });

  it("作者玩自己的也算；同一個帳號換 IP 還是同一個人，數字送再多都只加一", async () => {
    const mine = { code: CODE, player: playerPass("u1"), plays: 999 };
    await post(mine);
    await post(mine, "5.6.7.8");
    expect(addPlay.mock.calls).toEqual([[joinedId(CODE)]]);
  });

  it("沒有對得上的 id、也沒有通行證的不收，連共享狀態都不查", async () => {
    for (const body of [{ code: CODE }, { code: CODE, id: "from-0" }, { code: CODE, player: "u1.偽造" }, { code: "亂寫", player: playerPass("u1") }, null]) expect(await post(body)).toBe(400);
    expect(isShared).not.toHaveBeenCalled();
  });

  it.each([
    ["沒在共享", () => isShared.mockResolvedValue(false)],
    ["超過上限", () => allowPlay.mockResolvedValue(false)],
    ["Redis 連不上", () => allowPlay.mockRejectedValue(new Error("down"))],
  ])("%s就不算，照樣回 204", async (_, prepare) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    prepare();
    expect(await post({ id: joinedId(CODE), code: CODE })).toBe(204);
    expect(addPlay).not.toHaveBeenCalled();
  });
});
