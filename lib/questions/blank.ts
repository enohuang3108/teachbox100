import type { Question } from "./types";

/** 填空題的空格，存檔、匯入、提示詞都寫這個 */
export const BLANK = "＿＿";

/** 老師會打的寫法：底線（半形、全形）、空的括號 */
const MARKS = /[_＿]+|[（(]\s*[)）]/g;
/** 沒有底線或括號才看圈和方框，題目講圖形時才不會誤判。英文字母 O 不算，英語題會分不清 */
const SHAPES = /[○◯▢□]+/g;

/** 各種寫法都換成 BLANK */
export function withBlanks(text: string) {
  const marked = text.replace(MARKS, BLANK);
  return marked.includes(BLANK) ? marked : text.replace(SHAPES, BLANK);
}

/** 空格把題目切成幾段；段數減一就是空格數 */
export const blankParts = (text: string) => withBlanks(text).split(BLANK);

/** 一個選項填進 count 個空格，各填什麼。多個空格時選項用頓號分段 */
export const fillsOf = (option: string, count: number) =>
  count === 1 ? [option.trim()] : option.split(/[、，,]/).map((s) => s.trim());

/** 填好的整句 */
export function filledText({ text, answer }: Pick<Question, "text" | "answer">) {
  const parts = blankParts(text);
  const fills = fillsOf(answer, parts.length - 1);
  return parts.map((part, i) => part + (i < parts.length - 1 ? (fills[i] ?? BLANK) : "")).join("");
}

/** 空格與選項對不對得上；沒問題是 null */
export function blankError(text: string, options: string[]): string | null {
  const count = blankParts(text).length - 1;
  if (count === 0) return `填空題的題目要有空格，用「${BLANK}」標出來`;
  const fits = options.every((o) => {
    const fills = fillsOf(o, count);
    return fills.length === count && fills.every(Boolean);
  });
  return fits ? null : `題目有 ${count} 個空格，每個選項要用「、」分成 ${count} 段，例如「新、快」`;
}
