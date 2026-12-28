import { ALPHABET } from "@/lib/live-room";

/**
 * 平板連上一台裝置時出一個隨機題目，對方要用這間房的鑰匙簽名，才認他是老師。
 * 怎麼知道是哪一把鑰匙：
 * - 掃 QR：網址帶著公鑰的指紋（seal，128 位元），湊不出另一把一樣的。
 * - 手動輸入：只有 6 碼房號（30 位元）可以比，理論上湊得出來，所以房號用很慢的算法算，
 *   每試一把鑰匙都要付這個代價。安全性比掃 QR 低。
 */
export const CODE_LENGTH = 6;
const CURVE = { name: "ECDSA", namedCurve: "P-256" };
/** 房號要重複算幾次：平板只算一次（一秒內），想湊的人要算十億次 */
const CODE_ROUNDS = 600_000;
const SIGN = { name: "ECDSA", hash: "SHA-256" };

export type Proof = { key: string; sig: string };

const hex = (data: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(data), (b) => b.toString(16).padStart(2, "0")).join("");
const bytes = (text: string) => Uint8Array.from(text.match(/../g) ?? [], (b) => parseInt(b, 16));

async function codeOf(key: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey("raw", key, "PBKDF2", false, ["deriveBits"]);
  const salt = new TextEncoder().encode("teachbox100-rail-rush-code");
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: CODE_ROUNDS }, base, CODE_LENGTH * 8);
  return Array.from(new Uint8Array(bits), (b) => ALPHABET[b % ALPHABET.length]).join("");
}
const sealOf = async (key: Uint8Array<ArrayBuffer>) => hex(await crypto.subtle.digest("SHA-256", key)).slice(0, 32);
/** 兩邊的連線 id 一起簽：把題目轉給真老師、再拿他的簽名來用，會對不上 */
const message = (nonce: string, teacher: string, student: string) => new TextEncoder().encode(JSON.stringify([nonce, teacher, student]));

export const makeNonce = () => hex(crypto.getRandomValues(new Uint8Array(16)));

export async function makeIdentity() {
  const pair = await crypto.subtle.generateKey(CURVE, false, ["sign", "verify"]);
  const key = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  return {
    code: await codeOf(key),
    seal: await sealOf(key),
    prove: async (nonce: string, teacher: string, student: string): Promise<Proof> => ({
      key: hex(key),
      sig: hex(await crypto.subtle.sign(SIGN, pair.privateKey, message(nonce, teacher, student))),
    }),
  };
}

/** seal 是 QR 帶來的指紋；手動輸入房號的沒有，才退回比房號 */
export async function isTeacher({ code, seal }: { code: string; seal?: string }, proof: Proof, nonce: string, teacher: string, student: string) {
  try {
    const key = bytes(String(proof.key));
    if (seal && (await sealOf(key)) !== seal.toLowerCase()) return false;
    const publicKey = await crypto.subtle.importKey("raw", key, CURVE, false, ["verify"]);
    if (!(await crypto.subtle.verify(SIGN, publicKey, bytes(String(proof.sig)), message(nonce, teacher, student)))) return false;
    return !!seal || (await codeOf(key)) === code; // 最慢的放最後
  } catch {
    return false; // 亂填的鑰匙
  }
}
