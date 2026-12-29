import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotCached } from "@/lib/library/cached";
import { POST } from "./route";

const readBank = vi.fn();
const followBanks = vi.fn();
const allowCodeRead = vi.fn();
const allowGuess = vi.fn();
const refundGuess = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/library/sharing", () => ({ readBank: (...a: unknown[]) => readBank(...a), followBanks: (...a: unknown[]) => followBanks(...a) }));
vi.mock("@/lib/short-link", () => ({
  allowCodeRead: (...a: unknown[]) => allowCodeRead(...a),
  allowGuess: (...a: unknown[]) => allowGuess(...a),
  refundGuess: (...a: unknown[]) => refundGuess(...a),
  changedAt: vi.fn(),
  noteChanged: vi.fn(),
}));
const post = (body: unknown) => POST(new Request("http://x/api/bank-codes", { method: "POST", headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" }, body: typeof body === "string" ? body : JSON.stringify(body) }));

beforeEach(() => {
  readBank.mockReset().mockResolvedValue({ title: "自然" });
  followBanks.mockReset().mockResolvedValue({ banks: [], next: 0 });
  allowCodeRead.mockReset().mockResolvedValue(true);
  allowGuess.mockReset().mockResolvedValue("yes");
  refundGuess.mockReset();
});

describe("POST /api/bank-codes", () => {
  it("查到了不算猜錯；查不到的那一次不還", async () => {
    expect((await post({ code: "K7M3QP" })).status).toBe(200);
    expect(refundGuess).toHaveBeenCalledWith("1.2.3.4");
    refundGuess.mockClear();
    readBank.mockResolvedValue("closed");
    expect((await post({ code: "K7M3QP" })).status).toBe(404);
    expect(refundGuess).not.toHaveBeenCalled();
  });

  it("預覽一次只給 30 題，附總題數；沒說從哪裡開始就給整份", async () => {
    readBank.mockResolvedValue({ title: "自然", version: 3, questions: Array.from({ length: 65 }, (_, i) => i) });
    const get = async (from?: number) => (await post({ code: "K7M3QP", from })).json();
    expect(await get(0)).toMatchObject({ total: 65, version: 3, questions: Array.from({ length: 30 }, (_, i) => i) });
    expect((await get(60)).questions).toEqual([60, 61, 62, 63, 64]);
    expect((await get()).questions).toHaveLength(65);
  });

  it("下架跟找不到分得出來，也不算猜錯", async () => {
    readBank.mockResolvedValue("removed");
    expect((await post({ code: "K7M3QP" })).status).toBe(410);
    expect(refundGuess).toHaveBeenCalledTimes(1);
  });

  it("全站猜錯太多：快取裡有的照給、也不算猜錯；沒有的先擋下", async () => {
    allowGuess.mockResolvedValue("cached");
    expect((await post({ code: "K7M3QP" })).status).toBe(200);
    expect(readBank).toHaveBeenCalledWith("K7M3QP", true);
    expect(refundGuess).toHaveBeenCalledTimes(1);
    readBank.mockRejectedValue(new NotCached());
    expect((await post({ code: "K7M3QP" })).status).toBe(429);
    expect(refundGuess).toHaveBeenCalledTimes(1);
  });

  it("更新加入過的不算猜", async () => {
    expect((await post({ banks: [{ id: "from-a", code: "K7M3QP", version: 1 }] })).status).toBe(200);
    expect(allowGuess).not.toHaveBeenCalled();
  });

  it.each([
    ["太頻繁", 429, () => allowCodeRead.mockResolvedValue(false), { code: "K7M3QP" }],
    ["猜太多次", 429, () => allowGuess.mockResolvedValue("no"), { code: "K7M3QP" }],
    ["代碼格式不對", 400, () => {}, { code: "K7M3Q0" }],
    ["從第幾題開始不是數字", 400, () => {}, { code: "K7M3QP", from: -1 }],
    ["一次問太多份", 400, () => {}, { banks: Array(51).fill({ id: "from-a", code: "K7M3QP", version: 1 }) }],
    ["不是 JSON", 400, () => {}, "{"],
  ])("%s回 %i，不讀題庫", async (_, status, prepare, body) => {
    prepare();
    expect((await post(body)).status).toBe(status);
    expect(readBank).not.toHaveBeenCalled();
    expect(followBanks).not.toHaveBeenCalled();
  });

  it("連不上回 503", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    readBank.mockRejectedValue(new Error("down"));
    expect((await post({ code: "K7M3QP" })).status).toBe(503);
  });
});
