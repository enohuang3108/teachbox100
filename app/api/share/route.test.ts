import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { encodeSetup } from "@/lib/monopoly/share";
import { DEFAULT_SETTINGS } from "@/lib/monopoly/types";
import { POST } from "./route";

const allowRequest = vi.fn();
const allowWrite = vi.fn();
const findShare = vi.fn();
const createShare = vi.fn();
vi.mock("@/lib/short-link", () => ({
  allowRequest: (...a: unknown[]) => allowRequest(...a),
  allowWrite: (...a: unknown[]) => allowWrite(...a),
  requestWait: async () => 37,
}));
vi.mock("@/lib/shares", () => ({
  createShare: (...a: unknown[]) => createShare(...a),
  findShare: (...a: unknown[]) => findShare(...a),
}));

let validHash = "";
beforeAll(async () => {
  validHash = await encodeSetup({
    settings: DEFAULT_SETTINGS,
    players: [{ name: "小明", color: "#f43f5e", character: "cat" }],
    questions: null,
  });
});

const post = (body: unknown) =>
  POST(
    new Request("http://x/api/share", {
      method: "POST",
      headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

beforeEach(() => {
  allowRequest.mockReset().mockResolvedValue(true);
  allowWrite.mockReset().mockResolvedValue(true);
  findShare.mockReset().mockResolvedValue(null);
  createShare
    .mockReset()
    .mockResolvedValue({ id: "abcdEFGH", expiresAt: 1 });
});

describe("POST /api/share", () => {
  it("建立成功回 id，次數用第一個 IP 計", async () => {
    const res = await post({ unit: "monopoly", hash: validHash });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: "abcdEFGH", expiresAt: 1 });
    expect(allowRequest).toHaveBeenCalledWith("1.2.3.4");
    expect(allowWrite).toHaveBeenCalledWith("1.2.3.4", createShare.mock.calls[0][1].length);
  });

  // 表格在收集測試時就建好，那時 validHash 還沒算出來，所以每列給函式、跑的時候才取值
  it.each([
    ["不是 JSON", () => "{"],
    ["未知單元", () => ({ unit: "timer", hash: validHash })],
    ["單元和內容對不上", () => ({ unit: "wheel", hash: validHash })],
    ["壞掉的 payload", () => ({ unit: "monopoly", hash: "setup=AAAA" })],
  ])("%s 回 400，不碰資料庫", async (_, body) => {
    expect((await post(body())).status).toBe(400);
    expect(findShare).not.toHaveBeenCalled();
  });

  it("超過 256KB 回 413，不碰資料庫", async () => {
    const res = await post({
      unit: "monopoly",
      hash: "setup=" + "A".repeat(256_001),
    });
    expect(res.status).toBe(413);
    expect(allowRequest).not.toHaveBeenCalled();
  });

  it("超過次數回 429，不建立", async () => {
    allowRequest.mockResolvedValue(false);
    const res = await post({ unit: "monopoly", hash: validHash });
    // 視窗照著倒數
    expect([res.status, await res.json()]).toEqual([429, { error: "minute", wait: 37 }]);
    expect(createShare).not.toHaveBeenCalled();
  });

  it("超過次數時連內容都不解，壞資料也算次數", async () => {
    await post({ unit: "monopoly", hash: "setup=AAAA" });
    expect(allowRequest).toHaveBeenCalledTimes(1);
    allowRequest.mockResolvedValue(false);
    expect((await post({ unit: "monopoly", hash: "setup=AAAA" })).status).toBe(429);
  });

  it("寫入量用完回 429 並說是今天的，不建立；分享過的同一份不扣量", async () => {
    allowWrite.mockResolvedValue(false);
    const res = await post({ unit: "monopoly", hash: validHash });
    expect([res.status, await res.json()]).toEqual([429, { error: "day" }]);
    expect(createShare).not.toHaveBeenCalled();
    allowWrite.mockClear();
    findShare.mockResolvedValue({ id: "abcdEFGH", expiresAt: 1 });
    expect((await post({ unit: "monopoly", hash: validHash })).status).toBe(200);
    expect(allowWrite).not.toHaveBeenCalled();
  });

  it("資料庫出錯回 503", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    createShare.mockRejectedValue(new Error("down"));
    expect((await post({ unit: "monopoly", hash: validHash })).status).toBe(
      503,
    );
  });
});
