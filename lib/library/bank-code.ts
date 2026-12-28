import type { Question } from "@/lib/questions/types";

/** 題庫代碼用的字：去掉 0O、1IL、2Z、5S、8B、UV 裡容易看錯的那一個。27 的 6 次方約 3.9 億種 */
export const CODE_CHARS = "23456789ACDEFGHJKMNPQRTVWXY";
const LOOKALIKE: Record<string, string> = { Z: "2", S: "5", B: "8", U: "V" };
const CODE = new RegExp(`^[${CODE_CHARS}]{6}$`);

export const isBankCode = (v: unknown): v is string => typeof v === "string" && CODE.test(v);

/** 從 /b/<代碼> 導到「我的教材」時，網址 # 後面的樣子 */
export const BANK_REF = "bank=";

/** 收代碼、b/代碼或整串網址；不分大小寫，中間有空白或看錯的字（Z 當 2）也認得 */
export function bankCodeFrom(input: string) {
  const raw = input.trim().match(/^(?:.*(?:^|\/)b\/|.*#bank=)?([A-Za-z0-9 -]{6,12})\/?$/)?.[1];
  const code = raw?.replace(/[ -]/g, "").toUpperCase().replace(/[ZSBU]/g, (c) => LOOKALIKE[c]);
  return isBankCode(code) ? code : null;
}

/** 作者沒填名字時 */
export const NO_NAME = "一位老師";
export const MAX_AUTHOR = 20;
/** 名字會給別人看：不收 email 與看不見的字。空字串代表不留名字 */
export const isAuthorName = (v: unknown): v is string =>
  typeof v === "string" && v === v.trim() && Array.from(v).length <= MAX_AUTHOR && !/[@＠\p{C}]/u.test(v);

/** 加入的題庫從哪裡來 */
export interface BankSource {
  code: string;
  author: string;
  /** 作者那一份的版本；越大越新 */
  version: number;
  /** 作者停止分享或刪掉了，這是最後一版 */
  closed?: boolean;
}
/** 加入的題庫 id 都是這個開頭：伺服器不替它們產生代碼，別人的題庫才不會被轉分享 */
export const JOINED = "from-";

/** 用代碼讀到的一份題庫 */
export interface SharedBank extends Omit<BankSource, "closed"> {
  /** 由代碼算出來、推不回代碼：每台裝置加入同一份都是同一個 id，放進網頁也不會洩漏代碼 */
  id: string;
  title: string;
  questions: Question[];
}
export interface FollowRequest {
  banks: Pick<SharedBank, "id" | "code" | "version">[];
}
export interface FollowResponse {
  banks: ({ id: string; state: "closed" } | { id: string; state: "same"; author: string } | { id: string; state: "new"; bank: SharedBank })[];
  /** 這次處理到第幾份；一次放不完就從這裡再要 */
  next: number;
}

/** 作者自己的題庫各自的代碼：題庫 id → 代碼與有沒有開著 */
export interface Sharing {
  author: string;
  banks: Record<string, { code: string; open: boolean }>;
}
