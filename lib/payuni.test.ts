import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkoutForm, payuniConfig, readResult, seal, signOf, unseal, type PayuniConfig } from "./payuni";

vi.mock("server-only", () => ({}));

// 官方 Node.js 範例的金鑰與答案：https://docs.payuni.com.tw/web/#/7/312
const KEYS = { key: "12345678901234567890123456789012", iv: "1234567890123456" };
const PLAIN = "MerID=AAA&MerTradeNO=BBB&Prod=%E5%95%86%E5%93%81%E8%AA%AA%E6%98%8E";
const SEALED =
  "47396636346f66735853533167396942344f587a3775696b34732b596e70452b675270564f73536b7753446c6a4d77526d4e374256514173672b6c78616d4533504d475152642b362f4530626f446e4f6356533969756c743a3a3a4b5961342f4635456965743069385a784b6277704a413d3d";
const SIGN = "E97180D78C8378D64A188D292938B9D2717034F292B626019B01DF160AEFC0B7";
const CONFIG: PayuniConfig = { merId: "SHOP1", ...KEYS, api: "https://sandbox-api.payuni.com.tw/api" };

const reply = (info: Record<string, string>, sign?: string) => {
  const sealed = seal(new URLSearchParams(info).toString(), KEYS), form = new FormData();
  form.set("EncryptInfo", sealed);
  form.set("HashInfo", sign ?? signOf(sealed, KEYS));
  return form;
};
const PAID = { MerID: "SHOP1", MerTradeNo: "abc", TradeAmt: "180", Status: "SUCCESS", TradeStatus: "1" };

describe("PAYUNi 加解密", () => {
  it("跟官方文件的範例答案一模一樣", () => {
    expect(seal(PLAIN, KEYS)).toBe(SEALED);
    expect(signOf(SEALED, KEYS)).toBe(SIGN);
    expect(unseal(SEALED, KEYS)).toBe(PLAIN);
  });
});

describe("送去付款頁的表單", () => {
  it("內容解得開，金額、訂單與三個網址都對", () => {
    const { action, fields } = checkoutForm(CONFIG, { id: "abc", amount: 180, desc: "買杯咖啡支持專案 3 杯" }, "https://beta.test");
    expect(action).toBe("https://sandbox-api.payuni.com.tw/api/upp");
    expect(fields).toMatchObject({ MerID: "SHOP1", Version: "2.0", HashInfo: signOf(fields.EncryptInfo, KEYS) });
    const info = Object.fromEntries(new URLSearchParams(unseal(fields.EncryptInfo, KEYS)));
    expect(info).toMatchObject({
      MerID: "SHOP1",
      MerTradeNo: "abc",
      TradeAmt: "180",
      ProdDesc: "買杯咖啡支持專案 3 杯",
      ReturnURL: "https://beta.test/api/sponsor/return",
      NotifyURL: "https://beta.test/api/sponsor/notify",
      BackURL: "https://beta.test/sponsor",
    });
    expect(Math.abs(Number(info.Timestamp) - Date.now() / 1000)).toBeLessThan(5);
  });
});

describe("讀付款結果", () => {
  it("成功而且已付款才算付了", () => {
    expect(readResult(CONFIG, reply(PAID))).toEqual({ orderId: "abc", amount: 180, state: "paid" });
  });

  it("取號、待確認、銀行逾時是還沒確定；其他都是失敗", () => {
    const state = (over: Record<string, string>) => readResult(CONFIG, reply({ ...PAID, ...over }))?.state;
    expect(state({ TradeStatus: "0" })).toBe("pending");
    expect(state({ TradeStatus: "8" })).toBe("pending");
    expect(state({ Status: "UNKNOWN", TradeStatus: "" })).toBe("pending");
    expect(state({ TradeStatus: "2" })).toBe("failed");
    expect(state({ TradeStatus: "3" })).toBe("failed");
    expect(state({ Status: "CREDIT04001" })).toBe("failed");
  });

  it("簽章不對、內容被改、別家商店、缺欄位都不收", () => {
    expect(readResult(CONFIG, reply(PAID, "0".repeat(64)))).toBeNull();
    expect(readResult(CONFIG, reply(PAID, "short"))).toBeNull();
    expect(readResult(CONFIG, reply({ ...PAID, MerID: "OTHER" }))).toBeNull();
    expect(readResult(CONFIG, new FormData())).toBeNull();
    // 簽章對、但密文不是用這組金鑰做的
    const junk = new FormData();
    junk.set("EncryptInfo", "abcd");
    junk.set("HashInfo", signOf("abcd", KEYS));
    expect(readResult(CONFIG, junk)).toBeNull();
  });
});

describe("金鑰設定", () => {
  beforeEach(() => {
    vi.stubEnv("PAYUNI_MER_ID", "SHOP1");
    vi.stubEnv("PAYUNI_HASH_KEY", KEYS.key);
    vi.stubEnv("PAYUNI_HASH_IV", KEYS.iv);
    vi.stubEnv("PAYUNI_MODE", "");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("沒寫 live 就走測試區", () => {
    expect(payuniConfig()?.api).toBe("https://sandbox-api.payuni.com.tw/api");
    vi.stubEnv("PAYUNI_MODE", "live");
    expect(payuniConfig()?.api).toBe("https://api.payuni.com.tw/api");
  });

  it("少一個或長度不對就當沒設定", () => {
    vi.stubEnv("PAYUNI_HASH_KEY", "short");
    expect(payuniConfig()).toBeNull();
    vi.stubEnv("PAYUNI_HASH_KEY", KEYS.key);
    vi.stubEnv("PAYUNI_MER_ID", "");
    expect(payuniConfig()).toBeNull();
  });
});
