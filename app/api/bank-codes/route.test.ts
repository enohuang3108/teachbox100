import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const readBank = vi.fn();
const followBanks = vi.fn();
const allowCodeRead = vi.fn();
const allowGuess = vi.fn();
const refundGuess = vi.fn();
vi.mock("@/lib/library/sharing", () => ({ readBank: (...a: unknown[]) => readBank(...a), followBanks: (...a: unknown[]) => followBanks(...a) }));
vi.mock("@/lib/short-link", () => ({
  allowCodeRead: (...a: unknown[]) => allowCodeRead(...a),
  allowGuess: (...a: unknown[]) => allowGuess(...a),
  refundGuess: (...a: unknown[]) => refundGuess(...a),
}));
const post = (body: unknown) => POST(new Request("http://x/api/bank-codes", { method: "POST", headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" }, body: typeof body === "string" ? body : JSON.stringify(body) }));

beforeEach(() => {
  readBank.mockReset().mockResolvedValue({ title: "自然" });
  followBanks.mockReset().mockResolvedValue({ banks: [], next: 0 });
  allowCodeRead.mockReset().mockResolvedValue(true);
  allowGuess.mockReset().mockResolvedValue(true);
  refundGuess.mockReset();
});

describe("POST /api/bank-codes", () => {
  it("查到了不算猜錯；查不到的那一次不還", async () => {
    expect((await post({ code: "K7M3QP" })).status).toBe(200);
    expect(refundGuess).toHaveBeenCalledWith("1.2.3.4");
    refundGuess.mockClear();
    readBank.mockResolvedValue(null);
    expect((await post({ code: "K7M3QP" })).status).toBe(404);
    expect(refundGuess).not.toHaveBeenCalled();
  });

  it("更新加入過的不算猜", async () => {
    expect((await post({ banks: [{ id: "from-a", code: "K7M3QP", version: 1 }] })).status).toBe(200);
    expect(allowGuess).not.toHaveBeenCalled();
  });

  it.each([
    ["太頻繁", 429, () => allowCodeRead.mockResolvedValue(false), { code: "K7M3QP" }],
    ["猜太多次", 429, () => allowGuess.mockResolvedValue(false), { code: "K7M3QP" }],
    ["代碼格式不對", 400, () => {}, { code: "K7M3Q0" }],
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
