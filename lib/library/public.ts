import type { Difficulty } from "@/lib/questions/types";

/** 位置就是存的數字；沒填是 UNSORTED */
export const GRADES = ["不分年級", "一年級", "二年級", "三年級", "四年級", "五年級", "六年級", "七年級", "八年級", "九年級"];
export const SUBJECTS = ["國語文", "數學", "英語", "自然", "社會", "生活", "健體", "藝術", "綜合", "科技", "本土語", "其他"];
/** 老師沒填年級或科目 */
export const UNSORTED = "未分類";
export const NO_GRADE = -1;
export const gradeLabel = (grade: number) => GRADES[grade] ?? UNSORTED;
/** 「三年級・自然」；兩個都沒填只寫一次未分類 */
export const placeLabel = (grade: number, subject: string) => [...new Set([gradeLabel(grade), subject])].join("・");

export const REASONS = { privacy: "有學生姓名或個資", copyright: "出版社或別人的題目", unfit: "內容不適合學生", wrong: "題目或答案錯很多" };
export type Reason = keyof typeof REASONS;

export const isGrade = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < GRADES.length;
export const isSubject = (v: unknown): v is string => SUBJECTS.includes(v as string);
/** 檢舉要說清楚哪裡有問題，管理者才看得懂 */
export const MIN_NOTE = 5;
export const MAX_NOTE = 200;
export const isNote = (v: unknown): v is string => typeof v === "string" && v === v.trim() && v.length >= MIN_NOTE && v.length <= MAX_NOTE;
export const isReason = (v: unknown): v is Reason => typeof v === "string" && Object.hasOwn(REASONS, v);

/** 共享題庫清單上的一份 */
export interface PublicBank {
  /** 加入之後在自己清單裡的 id */
  id: string;
  code: string;
  title: string;
  author: string;
  grade: number;
  subject: string;
  counts: Record<Difficulty, number>;
  /** 大家玩過幾局 */
  plays: number;
}
export type Cursor = [plays: number, seq: number];
export interface PublicSearch {
  query: string;
  grade: number | null;
  subject: string | null;
  /** 只看官方的 108 課綱題庫 */
  official: boolean;
  /** 從哪裡接著看；第一頁是 null */
  after: Cursor | null;
  /** grade 只給官方題庫：由一年級排到九年級，一次全部給 */
  sort: "plays" | "new" | "grade";
}
export interface PublicPage {
  banks: PublicBank[];
  next: Cursor | null;
}
export const MAX_QUERY = 20;
export const isPublicSearch = (v: unknown): v is PublicSearch => {
  const s = v as PublicSearch | null;
  return (
    typeof s?.query === "string" && s.query.length <= MAX_QUERY &&
    (s.grade === null || s.grade === NO_GRADE || isGrade(s.grade)) &&
    (s.subject === null || s.subject === UNSORTED || isSubject(s.subject)) &&
    typeof s.official === "boolean" &&
    (s.sort === "plays" || s.sort === "new" || (s.sort === "grade" && s.official)) &&
    (s.after === null || (Array.isArray(s.after) && s.after.length === 2 && s.after.every((n) => Number.isSafeInteger(n))))
  );
};
/** 搜尋條件跟網址互轉；預設值不寫，同一組條件永遠是同一個網址，快取才對得到 */
export function searchParams({ query, grade, subject, official, after, sort }: PublicSearch) {
  const params = new URLSearchParams();
  if (query) params.set("query", query);
  if (grade !== null) params.set("grade", String(grade));
  if (subject !== null) params.set("subject", subject);
  if (official) params.set("official", "1");
  if (sort !== "plays") params.set("sort", sort);
  if (after) params.set("after", after.join(","));
  return params;
}
/** 看不懂的條件回 null */
export function searchFrom(params: URLSearchParams): PublicSearch | null {
  const grade = params.get("grade");
  const search = {
    query: params.get("query") ?? "",
    grade: grade === null ? null : Number(grade || NaN),
    subject: params.get("subject"),
    official: params.get("official") === "1",
    after: params.get("after")?.split(",").map((n) => Number(n || NaN)) ?? null,
    sort: params.get("sort") ?? "plays",
  };
  return isPublicSearch(search) ? search : null;
}

const letters = (word: string) => Array.from(word.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""));
const pairs = (chars: string[]) => chars.slice(1).map((c, i) => chars[i] + c);
/** 名稱存成哪些片段 */
export function titleTerms(title: string) {
  const chars = letters(title);
  return [...new Set([...chars, ...pairs(chars)])];
}
/** 找的時候這些片段都要有；空白隔開的每個詞都要符合 */
export const queryTerms = (query: string) =>
  [...new Set(query.split(/\s+/).flatMap((word) => {
    const chars = letters(word);
    return chars.length === 1 ? chars : pairs(chars);
  }))];

/** 老師會怎麼說科目。左邊任何一個都算右邊那一科 */
const SAID: Record<string, string> = {
  國語文: "國語文", 國語: "國語文", 國文: "國語文", 語文: "國語文", 數學: "數學", 英語: "英語", 英文: "英語", 自然: "自然", 社會: "社會", 生活: "生活",
  健康與體育: "健體", 健體: "健體", 體育: "健體", 健康: "健體", 藝術: "藝術", 綜合活動: "綜合", 綜合: "綜合", 科技: "科技", 資訊: "科技", 本土語: "本土語", 臺語: "本土語", 台語: "本土語",
};
const NUMBERS = "一二三四五六七八九";
const PLACE = new RegExp(`(不分年級|[${NUMBERS}1-9]年級|國[一二三]|小[一二三四五六]|${Object.keys(SAID).sort((a, b) => b.length - a.length).join("|")})`);
/** 國一是七年級；數字跟國字都行 */
function gradeSaid(text: string) {
  if (text === "不分年級") return 0;
  const digit = [...text].map((c) => NUMBERS.indexOf(c) + 1 || Number(c) || 0).find(Boolean) ?? 0;
  return text.startsWith("國") ? digit + 6 : digit;
}
/** 搜尋的一段：名稱裡要有這些字，或者就是這個年級、這一科 */
export interface Wanted {
  terms: string[];
  grade?: number;
  subject?: string;
}
/** 「三年級數學 分數」切成三段，每一段都要符合。清單上看得到年級與科目，老師就會拿來搜 */
export const wantedFrom = (query: string): Wanted[] =>
  query
    .normalize("NFKC")
    .split(/\s+/)
    .flatMap((word) => word.split(PLACE))
    .flatMap((part): Wanted[] => {
      const terms = queryTerms(part);
      if (!terms.length) return [];
      if (SAID[part]) return [{ terms, subject: SAID[part] }];
      return [PLACE.test(part) ? { terms, grade: gradeSaid(part) } : { terms }];
    });
