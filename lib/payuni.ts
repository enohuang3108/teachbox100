// 金鑰只能在伺服器用：被 client 元件 import 時 build 直接失敗
import "server-only";
import { createCipheriv, createDecipheriv, createHash, timingSafeEqual } from "node:crypto";

/** 統一金流 PAYUNi 整合式支付頁（UPP 2.0）。規格：https://docs.payuni.com.tw/web/#/7/34 */
export type PayuniConfig = { merId: string; key: string; iv: string; api: string };

/** 沒設定或長度不對就回 null，結帳會顯示暫時不能用。沒寫 live 一律走測試區，忘了設也不會動到真的錢 */
export function payuniConfig(): PayuniConfig | null {
  const merId = process.env.PAYUNI_MER_ID?.trim() ?? "";
  const key = process.env.PAYUNI_HASH_KEY?.trim() ?? "";
  const iv = process.env.PAYUNI_HASH_IV?.trim() ?? "";
  if (!merId || Buffer.byteLength(key) !== 32 || Buffer.byteLength(iv) !== 16) return null;
  const host = process.env.PAYUNI_MODE === "live" ? "api.payuni.com.tw" : "sandbox-api.payuni.com.tw";
  return { merId, key, iv, api: `https://${host}/api` };
}

type Keys = Pick<PayuniConfig, "key" | "iv">;

/** AES-256-GCM，密文與驗證碼用 ::: 接起來再轉 hex（官方格式） */
export function seal(plain: string, { key, iv }: Keys): string {
  const cipher = createCipheriv("aes-256-gcm", key, Buffer.from(iv));
  const text = cipher.update(plain, "utf8", "base64") + cipher.final("base64");
  return Buffer.from(`${text}:::${cipher.getAuthTag().toString("base64")}`).toString("hex");
}

export function unseal(sealed: string, { key, iv }: Keys): string {
  const [text, tag] = Buffer.from(sealed, "hex").toString().split(":::");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv), { authTagLength: 16 });
  decipher.setAuthTag(Buffer.from(tag ?? "", "base64"));
  return decipher.update(text, "base64", "utf8") + decipher.final("utf8");
}

export const signOf = (sealed: string, { key, iv }: Keys) =>
  createHash("sha256").update(`${key}${sealed}${iv}`).digest("hex").toUpperCase();

/** 瀏覽器要用表單 POST 到 PAYUNi 的網址與欄位。只收信用卡：ATM、超商要另外顯示繳費帳號，又要等幾天才知道有沒有付 */
export function checkoutForm(config: PayuniConfig, order: { id: string; amount: number; desc: string }, origin: string) {
  const info = new URLSearchParams({
    MerID: config.merId,
    MerTradeNo: order.id,
    TradeAmt: String(order.amount),
    Timestamp: String(Math.floor(Date.now() / 1000)),
    ProdDesc: order.desc,
    ReturnURL: `${origin}/api/sponsor/return`,
    NotifyURL: `${origin}/api/sponsor/notify`,
    BackURL: `${origin}/sponsor`,
    // 帶了任何一種，就只出現有帶的
    Credit: "1",
  });
  const EncryptInfo = seal(info.toString(), config);
  return {
    action: `${config.api}/upp`,
    fields: { MerID: config.merId, Version: "2.0", EncryptInfo, HashInfo: signOf(EncryptInfo, config) },
  };
}

export type PayuniResult = { orderId: string; amount: number; state: "paid" | "pending" | "failed" };

/** 讀 PAYUNi 送回來的結果（背景通知與前景返回同一種格式）。簽章、商店對不上就回 null */
export function readResult(config: PayuniConfig, form: FormData): PayuniResult | null {
  const sealed = form.get("EncryptInfo"), sign = form.get("HashInfo");
  if (typeof sealed !== "string" || typeof sign !== "string") return null;
  const want = Buffer.from(signOf(sealed, config)), got = Buffer.from(sign);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  let info: URLSearchParams;
  try {
    info = new URLSearchParams(unseal(sealed, config));
  } catch {
    return null;
  }
  const orderId = info.get("MerTradeNo");
  if (info.get("MerID") !== config.merId || !orderId) return null;
  const status = info.get("Status"), trade = info.get("TradeStatus");
  // 0 取號成功（ATM、超商還沒繳）、8 待確認；UNKNOWN 是銀行逾時沒回，之後會再通知
  const pending = status === "UNKNOWN" || status === "UNAPPROVED" || (status === "SUCCESS" && (trade === "0" || trade === "8"));
  return {
    orderId,
    amount: Number(info.get("TradeAmt")),
    state: status === "SUCCESS" && trade === "1" ? "paid" : pending ? "pending" : "failed",
  };
}
