import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { encodeSetup } from "@/lib/monopoly/share";
import { DEFAULT_SETTINGS } from "@/lib/monopoly/types";
import { territoryShare } from "@/lib/territory/share";
import { timerShare } from "@/lib/timer/share";
import { GET } from "./route";

const readShare = vi.fn();
vi.mock("@/lib/shares", () => ({
  readShare: (...a: unknown[]) => readShare(...a),
}));

const allowShareRead = vi.fn(async () => true);
vi.mock("@/lib/short-link", () => ({ allowShareRead: () => allowShareRead() }));

const get = (id: string) =>
  GET(new Request(`http://x/api/share/${id}`), {
    params: Promise.resolve({ id }),
  });

let monopolyDefault = "";
let territoryCustom = "";
let timer = "";
beforeAll(async () => {
  monopolyDefault = await encodeSetup({
    settings: DEFAULT_SETTINGS,
    players: [{ name: "小明", color: "#f43f5e", character: "cat" }],
    questions: null,
  });
  territoryCustom = await territoryShare.encode({
    bank: [
      {
        id: "q1",
        type: "choice",
        text: "1+1",
        options: ["1", "2"],
        answer: "2",
      },
    ],
    cap: "hard",
    names: ["紅", "藍"],
    countdown: 3,
    size: "auto",
    title: "三年級加法",
  });
  timer = await timerShare.encode({
    mode: "timer",
    seconds: 60,
    date: "2026-10-19",
    slots: [],
    warnMin: 1,
  });
});

beforeEach(() => {
  readShare.mockReset();
});

describe("GET /api/share/[id]", () => {
  it("回內容、到期日、遊戲名稱與自訂題庫名稱", async () => {
    readShare.mockResolvedValue({ unit: "quiz-territory", hash: territoryCustom, expiresAt: 1 });
    const res = await get("abcdEFGH");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      unit: "quiz-territory",
      hash: territoryCustom,
      expiresAt: 1,
      game: "領地戰",
      bank: "三年級加法",
    });
    expect(readShare).toHaveBeenCalledWith("abcdEFGH");
  });

  it("沒帶題目的出題遊戲標示範題庫", async () => {
    readShare.mockResolvedValue({ unit: "monopoly", hash: monopolyDefault, expiresAt: 1 });
    expect(await (await get("abcdEFGH")).json()).toMatchObject({
      bank: "示範題庫",
    });
  });

  it("沒有題庫的單元不回 bank", async () => {
    readShare.mockResolvedValue({ unit: "timer", hash: timer, expiresAt: 1 });
    expect(await (await get("abcdEFGH")).json()).not.toHaveProperty("bank");
  });

  it("格式不對回 400，不碰資料庫", async () => {
    expect((await get("abc")).status).toBe(400);
    expect(readShare).not.toHaveBeenCalled();
  });

  it("找不到或內容壞掉回 404", async () => {
    readShare.mockResolvedValue(null);
    expect((await get("abcdEFGH")).status).toBe(404);
    readShare.mockResolvedValue({ unit: "monopoly", hash: "setup=AAAA", expiresAt: 1 });
    expect((await get("abcdEFGH")).status).toBe(404);
  });

  it("資料庫連不上回 503", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    readShare.mockRejectedValue(new Error("down"));
    expect((await get("abcdEFGH")).status).toBe(503);
  });
});

it("同一個地方一分鐘內試太多次就擋，不碰資料庫", async () => {
  readShare.mockClear();
  allowShareRead.mockResolvedValueOnce(false);
  expect((await get("abcdEFGH")).status).toBe(429);
  expect(readShare).not.toHaveBeenCalled();
});
