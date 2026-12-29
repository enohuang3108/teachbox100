import { SPEECH_RATES } from "@/lib/questions/types";

/** 跟著帳號的預設輔助設定。朗讀用哪個聲音每台裝置不同，不放進來。伺服器也用，別 import 瀏覽器的東西 */
export interface Assist {
  reading: boolean;
  speechRate: number;
  zhuyin: boolean;
}

export const isAssist = (v: unknown): v is Assist => {
  const a = v as Assist | null;
  return typeof a === "object" && a !== null && typeof a.reading === "boolean" && typeof a.zhuyin === "boolean" && SPEECH_RATES.includes(a.speechRate as never) && Object.keys(a).length === 3;
};
/** 資料庫回來的欄位順序不一定一樣，一欄一欄比 */
export const sameAssist = (a?: Assist | null, b?: Assist | null) => a === b || (!!a && !!b && a.reading === b.reading && a.speechRate === b.speechRate && a.zhuyin === b.zhuyin) || (!a && !b);
