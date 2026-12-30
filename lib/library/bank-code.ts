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

/** 少於這個題數不能公開：多半是試做。給朋友的連結不限 */
export const MIN_SHARED = 5;

/** 預覽一次給幾題；看到倒數第 10 題就拿下一批 */
export const PREVIEW_PAGE = 30;
export type BankPage = SharedBank & { total: number };

/** 作者沒填名字時 */
export const NO_NAME = "穿短褲的姚老師";
export const MAX_AUTHOR = 20;
/** 只列能用的：擋掉 email、標籤與程式碼的符號、看不見或會疊字的字元，還有長得像英文的別種字母 */
const NAME = /^[\p{Script=Han}\p{Script=Bopomofo}A-Za-zＡ-Ｚａ-ｚÀ-ÖØ-öø-žǍ-ǜẠ-ỹ\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Nd}\p{Extended_Pictographic}\uFE0F ー々·・．.，、。！!？?～~：（）()'’_-]*$/u;
/** 去掉附加符號後還是長得像英文的字 */
const LOOKS_LIKE: Record<string, string> = { "0": "o", 〇: "o", ø: "o", ŧ: "t", ħ: "h" };
/** 網站的名字：教學箱子、TeachBox。中間塞空白標點、全形、簡體都算；別人用了像官方 */
export const isOfficialName = (name: string) =>
  /teachbox|教[學学]箱/.test(name.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "").replace(/[0〇øŧħ]/g, (c) => LOOKS_LIKE[c]));
/** 名字會給別人看，伺服器也用這個擋。空字串代表不留名字 */
export const isAuthorName = (v: unknown): v is string => typeof v === "string" && v === v.trim() && Array.from(v).length <= MAX_AUTHOR && NAME.test(v) && !isOfficialName(v);

/** 加入的題庫從哪裡來 */
export interface BankSource {
  code: string;
  author: string;
  /** 作者那一份的版本；越大越新 */
  version: number;
  /** 作者收回、刪掉，或被檢舉在等管理者看：先停在最後一版，恢復了再繼續更新 */
  closed?: boolean;
}
/** 加入的題庫 id 都是這個開頭：伺服器不替它們產生代碼，別人的題庫才不會被轉分享 */
export const JOINED = "from-";

/** 用代碼讀到的一份題庫 */
export interface SharedBank extends Omit<BankSource, "closed"> {
  /** 由代碼算出來、推不回代碼：每台裝置加入同一份都是同一個 id，放進網頁也不會洩漏代碼 */
  id: string;
  title: string;
  grade?: number;
  subject?: string;
  questions: Question[];
}
/** 用共享中的題庫開始了一局。id 是加入的題庫的；玩自己的沒有 id，靠 player */
export interface PlayRequest {
  code: string;
  id?: string;
  player?: string;
}
/** 同一份這麼久以內重複開始只算一局；大家的局數（伺服器）與我玩過（裝置）同一個規則 */
export const PLAY_GAP = 5 * 60_000;
export interface FollowRequest {
  banks: Pick<SharedBank, "id" | "code" | "version">[];
}
export interface FollowResponse {
  /** closed 是停止更新、留著最後一版；removed 是管理者下架，要從清單拿掉 */
  banks: ({ id: string; state: "closed" | "removed" } | { id: string; state: "same"; author: string } | { id: string; state: "new"; bank: SharedBank })[];
  /** 這次處理到第幾份；一次放不完就從這裡再要 */
  next: number;
}

/** 誰能用：只有自己、拿到連結或代碼的人、所有人（公開題庫找得到）。課程只有前兩種 */
export type Level = "private" | "link" | "public";
/** 沒有打開的原因：自己選的、題目太少不能公開；hidden 是被檢舉在等管理者看，removed 是被管理者下架 */
export type HoldReason = "private" | "small" | "hidden" | "removed";

/** 作者自己的題庫各自的代碼與狀態 */
export interface Sharing {
  author: string;
  /** 證明是這個帳號：開始一局時送出去，用帳號擋重複又不用查資料庫 */
  player: string;
  /** 這位老師自己每份玩過幾次，每台裝置加起來；加入別人的也有 */
  mine: Record<string, number>;
  banks: Record<
    string,
    {
      code: string;
      /** 代碼與連結能用 */
      open: boolean;
      /** 打開時，公開題庫找不找得到；沒有是找得到（這台存的是以前的） */
      listed?: boolean;
      /** 作者改過、還沒給別人看：他們看到的是舊的那一版 */
      behind?: boolean;
      reason: HoldReason | null;
      /** 大家玩過幾局 */
      plays: number;
    }
  >;
}

/** 這一份現在是哪一種 */
export const levelOf = (share?: { open: boolean; listed?: boolean }): Level => (!share?.open ? "private" : share.listed === false ? "link" : "public");
