import { ALPHABET } from "@/lib/live-room";

/**
 * 房號就是老師這間房的公鑰指紋：平板連上一台裝置時出一個隨機題目，
 * 對方要用對得上房號的鑰匙簽名，才認他是老師。知道房號的人沒有那把鑰匙，假冒不了。
 */
export const CODE_LENGTH = 6;
const CURVE = { name: "ECDSA", namedCurve: "P-256" };
const SIGN = { name: "ECDSA", hash: "SHA-256" };

export type Proof = { key: string; sig: string };

const hex = (data: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(data), (b) => b.toString(16).padStart(2, "0")).join("");
const bytes = (text: string) => Uint8Array.from(text.match(/../g) ?? [], (b) => parseInt(b, 16));

async function codeOf(key: Uint8Array<ArrayBuffer>) {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", key));
  return Array.from(hash.slice(0, CODE_LENGTH), (b) => ALPHABET[b % ALPHABET.length]).join("");
}
/** 兩邊的連線 id 一起簽：把題目轉給真老師、再拿他的簽名來用，會對不上 */
const message = (nonce: string, teacher: string, student: string) => new TextEncoder().encode(JSON.stringify([nonce, teacher, student]));

export const makeNonce = () => hex(crypto.getRandomValues(new Uint8Array(16)));

export async function makeIdentity() {
  const pair = await crypto.subtle.generateKey(CURVE, false, ["sign", "verify"]);
  const key = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  return {
    code: await codeOf(key),
    prove: async (nonce: string, teacher: string, student: string): Promise<Proof> => ({
      key: hex(key),
      sig: hex(await crypto.subtle.sign(SIGN, pair.privateKey, message(nonce, teacher, student))),
    }),
  };
}

export async function isTeacher(code: string, proof: Proof, nonce: string, teacher: string, student: string) {
  try {
    const key = bytes(String(proof.key));
    if ((await codeOf(key)) !== code) return false;
    const publicKey = await crypto.subtle.importKey("raw", key, CURVE, false, ["verify"]);
    return await crypto.subtle.verify(SIGN, publicKey, bytes(String(proof.sig)), message(nonce, teacher, student));
  } catch {
    return false; // 亂填的鑰匙
  }
}
