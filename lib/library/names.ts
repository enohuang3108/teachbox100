import { sharedQuestions, type SavedBank } from "@/lib/questions/library";
import { squeeze } from "./text";

const plain = (text: string) => text.normalize("NFKC").toLowerCase();
/** 名單也可以填座號；「12」「3號」在題目裡到處都是，不是姓名 */
const isName = (name: string) => Array.from(name).length >= 2 && /\p{L}/u.test(name) && !/^\d+號?$/.test(name);

/** 題庫裡出現了名單上的哪些姓名。只看會給別人的那些題目與名稱。伺服器判斷要不要公開、畫面說明是誰，用同一份 */
export function namesIn(bank: Pick<SavedBank, "title" | "questions" | "off">, names: string[]) {
  const text = [bank.title, ...sharedQuestions(bank).flatMap((q) => [q.text, ...(q.options ?? []), q.answer, q.explanation ?? ""])].join("\n");
  const loose = plain(text);
  const words = new Set(loose.match(/[a-z0-9]+/g));
  const close = text.split("\n").map(squeeze).join("\n");
  return [...new Set(names)].filter((raw) => {
    const name = squeeze(raw);
    if (!isName(name)) return false;
    // 英文名字要是完整的一個字：Al 不能配到 also
    const word = plain(raw).trim();
    // 單字直接查；有空白或標點的先確定有出現再細看，幾百個名字才不會每個都掃一遍
    if (/^[a-z0-9]+$/.test(word)) return words.has(word);
    if (/^[\x20-\x7e]+$/.test(word)) return loose.includes(word) && new RegExp(`(?<![a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`).test(loose);
    return close.includes(name);
  });
}
