import type { SavedBank } from "@/lib/questions/library";
import { activeQuestions } from "@/lib/questions/library";

const plain = (text: string) => text.normalize("NFKC").toLowerCase();
const tight = (text: string) => plain(text).replace(/\s+/g, "");
/** 名單也可以填座號；「12」「3號」在題目裡到處都是，不是姓名 */
const isName = (name: string) => Array.from(name).length >= 2 && /\p{L}/u.test(name) && !/^\d+號?$/.test(name);

/** 題庫裡出現了名單上的哪些姓名。只看會給別人的：名稱與沒有停用的題目。伺服器判斷要不要公開、畫面說明是誰，用同一份 */
export function namesIn(bank: Pick<SavedBank, "title" | "questions" | "off">, names: string[]) {
  const text = [bank.title, ...activeQuestions(bank).flatMap((q) => [q.text, ...(q.options ?? []), q.answer, q.explanation ?? ""])].join("\n");
  const loose = plain(text);
  const close = text.split("\n").map(tight).join("\n");
  return [...new Set(names)].filter((raw) => {
    const name = tight(raw);
    if (!isName(name)) return false;
    // 英文名字要是完整的一個字：Al 不能配到 also
    if (/^[\x20-\x7e]+$/.test(name)) return new RegExp(`(?<![a-z0-9])${plain(raw).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`).test(loose);
    return close.includes(name);
  });
}
