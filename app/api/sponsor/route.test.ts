import { seal, signOf, unseal } from "@/lib/payuni";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as checkout } from "./checkout/route";
import { POST as notify } from "./notify/route";
import { GET as backGet, POST as back } from "./return/route";

const KEYS = { key: "12345678901234567890123456789012", iv: "1234567890123456" };
const store = vi.hoisted(() => ({ allowCheckout: vi.fn(), createOrder: vi.fn(), settleOrder: vi.fn(), failOrder: vi.fn() }));
const revalidateTag = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/sponsor-store", () => store);
vi.mock("@/lib/sponsor-wall", () => ({ WALL_TAG: "wall" }));
vi.mock("next/cache", () => ({ revalidateTag }));

beforeEach(() => {
  vi.stubEnv("PAYUNI_MER_ID", "SHOP1");
  vi.stubEnv("PAYUNI_HASH_KEY", KEYS.key);
  vi.stubEnv("PAYUNI_HASH_IV", KEYS.iv);
  vi.spyOn(console, "error").mockImplementation(() => {});
  revalidateTag.mockReset();
  store.allowCheckout.mockReset().mockResolvedValue(true);
  store.createOrder.mockReset().mockResolvedValue({ id: "abc", amount: 180 });
  store.failOrder.mockReset();
  store.settleOrder.mockReset().mockResolvedValue("ok");
});

const buy = (body: unknown) => checkout(new Request("https://site.test/api/sponsor/checkout", { method: "POST", body: JSON.stringify(body) }));
const result = (over: Record<string, string> = {}, sign?: string) => {
  const sealed = seal(new URLSearchParams({ MerID: "SHOP1", MerTradeNo: "abc", TradeAmt: "180", Status: "SUCCESS", TradeStatus: "1", ...over }).toString(), KEYS);
  return new Request("https://site.test/", { method: "POST", body: new URLSearchParams({ EncryptInfo: sealed, HashInfo: sign ?? signOf(sealed, KEYS) }) });
};

describe("建立付款", () => {
  it("回傳送去 PAYUNi 的表單；前端塞的金額不理", async () => {
    const res = await buy({ cups: 3, name: " 小明\u200b老師 ", amount: 1 });
    expect(res.status).toBe(200);
    expect(store.createOrder).toHaveBeenCalledWith(3, "小明老師");
    const { fields } = await res.json();
    const info = new URLSearchParams(unseal(fields.EncryptInfo, KEYS));
    expect(info.get("TradeAmt")).toBe("180");
    expect(["Credit", "ATM", "CVS"].map((way) => info.get(way))).toEqual(["1", null, null]); // 只收信用卡
    expect(info.get("NotifyURL")).toBe("https://site.test/api/sponsor/notify");
  });

  it("杯數不對 400、按太多次 429、沒設金鑰或 Redis 壞掉 503", async () => {
    expect((await buy({ cups: 2 })).status).toBe(400);
    expect((await buy(null)).status).toBe(400);
    store.allowCheckout.mockResolvedValueOnce(false);
    expect((await buy({ cups: 1 })).status).toBe(429);
    store.createOrder.mockRejectedValueOnce(new Error("down"));
    expect((await buy({ cups: 1 })).status).toBe(503);
    vi.stubEnv("PAYUNI_HASH_KEY", "");
    expect((await buy({ cups: 1 })).status).toBe(503);
  });
});

describe("背景通知", () => {
  it("付款成功就記下來、更新名單", async () => {
    expect((await notify(result())).status).toBe(200);
    expect(store.settleOrder).toHaveBeenCalledWith("abc", 180);
    expect(revalidateTag).toHaveBeenCalledWith("wall");
  });

  it("偽造的不收、沒付成的不算付款但記下失敗、還沒確定的繼續等", async () => {
    expect((await notify(result({}, "0".repeat(64)))).status).toBe(400);
    expect(store.failOrder).not.toHaveBeenCalled();
    expect((await notify(result({ Status: "UNKNOWN" }))).status).toBe(200);
    expect(store.failOrder).not.toHaveBeenCalled();
    expect((await notify(result({ TradeStatus: "2" }))).status).toBe(200);
    expect(store.failOrder).toHaveBeenCalledWith("abc");
    expect(store.settleOrder).not.toHaveBeenCalled();
  });

  it("金額對不上不更新名單；存不進去回 500", async () => {
    store.settleOrder.mockResolvedValueOnce("mismatch");
    await notify(result());
    expect(revalidateTag).not.toHaveBeenCalled();
    store.settleOrder.mockRejectedValueOnce(new Error("down"));
    expect((await notify(result())).status).toBe(500);
  });
});

describe("付完款回來", () => {
  const to = async (req: Request) => {
    const res = await back(req);
    expect(res.status).toBe(303);
    return res.headers.get("location");
  };

  it("成功到感謝頁，失敗或偽造回贊助頁", async () => {
    expect(await to(result())).toBe("/sponsor/thanks?order=abc");
    expect(store.settleOrder).toHaveBeenCalledWith("abc", 180);
    expect(await to(result({ TradeStatus: "2" }))).toBe("/sponsor?status=failed");
    expect(await to(result({}, "0".repeat(64)))).toBe("/sponsor?status=failed");
    expect(backGet().headers.get("location")).toBe("/sponsor");
  });

  it("還沒確定、或錢付了但存不進去，都到感謝頁等，不說失敗", async () => {
    expect(await to(result({ Status: "UNKNOWN" }))).toBe("/sponsor/thanks?order=abc");
    expect(store.settleOrder).not.toHaveBeenCalled();
    store.settleOrder.mockRejectedValueOnce(new Error("down"));
    expect(await to(result())).toBe("/sponsor/thanks?order=abc");
  });
});
