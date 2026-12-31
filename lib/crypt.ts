// 金鑰只能在伺服器用
import "server-only";
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";

const VERSION = 1;

/** 一把主金鑰分出各用途的金鑰，登入的簽章也從這裡來 */
export function subkey(use: string) {
  const master = Buffer.from(process.env.DATA_KEY ?? "", "base64");
  if (master.length !== 32) throw new Error("DATA_KEY must be 32 bytes in base64");
  return Buffer.from(hkdfSync("sha256", master, "", `teachbox100:${use}`, 32));
}

/** 版本 1 byte｜iv 12｜驗證碼 16｜密文。context 綁住這份密文屬於哪一筆，搬到別筆就解不開 */
export function seal(text: string, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", subkey("seal"), iv).setAAD(Buffer.from(context));
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([Buffer.from([VERSION]), iv, cipher.getAuthTag(), body]);
}

export function unseal(sealed: Buffer, context: string) {
  if (sealed[0] !== VERSION) throw new Error("unknown seal version");
  const decipher = createDecipheriv("aes-256-gcm", subkey("seal"), sealed.subarray(1, 13), { authTagLength: 16 })
    .setAAD(Buffer.from(context))
    .setAuthTag(sealed.subarray(13, 29));
  return Buffer.concat([decipher.update(sealed.subarray(29)), decipher.final()]).toString("utf8");
}

/** 帶金鑰的雜湊：拿到資料庫的人不能用猜的名單去比對 */
export const digest = (text: string) => createHmac("sha256", subkey("digest")).update(text).digest();
