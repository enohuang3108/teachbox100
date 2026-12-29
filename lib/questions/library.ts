import { create } from "zustand";
import { persist } from "zustand/middleware";
import { followOtherTabs, noteRemoved } from "@/lib/library/state";
import { JOINED, type BankSource, type SharedBank } from "@/lib/library/bank-code";
import type { Question } from "./types";

/** 老師匯入、在瀏覽器出題或從分享連結收到的一份題庫；標題取自 Excel 檔名。各出題遊戲共用 */
export interface SavedBank {
  id: string;
  title: string;
  questions: Question[];
  /** 老師在編輯器取消勾選、這次不出的題目 id */
  off: string[];
  updatedAt: number;
  /** 用代碼加入、別人的題庫才有：跟著作者更新，不能直接改 */
  from?: BankSource;
  /** 年級與科目，共享題庫用來分類；沒填是未分類 */
  grade?: number;
  subject?: string;
  /** 內容不是自己出的（分享連結、另存、複製、示範題庫）：原本內容的指紋。改過內容就對不上，才會放進共享題庫 */
  copied?: string;
  /** 編輯時選了只有自己。上傳前就要記著，不然會先公開再收回；之後在清單上切換的以伺服器為準 */
  private?: true;
}

/** 老師自己新增的上限，登入後雲端也是這個數。收到分享連結不擋：擋了那場遊戲就沒有題目 */
export const MAX_BANKS = 50;

/** 存這份會不會超過上限；改既有的、同名覆蓋不算新增 */
export const bankOverLimit = (banks: SavedBank[], draft: Pick<BankDraft, "id" | "title">) =>
  banks.length >= MAX_BANKS && !banks.some((b) => b.id === draft.id || (!b.from && b.title === draft.title));

export type BankDraft = Pick<SavedBank, "title" | "questions" | "off" | "grade" | "subject" | "copied" | "private"> & { id?: string };

interface QuestionLibrary {
  banks: SavedBank[];
  /** 有 id 改那份；沒有 id 時同名題庫視為同一份，否則加到清單。存完排最上面，回傳 id 給單元選用 */
  saveBank: (draft: BankDraft) => string;
  removeBank: (id: string) => void;
}

export const useQuestionLibrary = create<QuestionLibrary>()(
  persist(
    (set, get) => ({
      banks: [],
      saveBank: ({ id, title, questions, off, ...more }) => {
        // 加入的題庫是別人的：同名不能蓋掉它，也不能存成它
        const same = id?.startsWith(JOINED) ? undefined : (id ?? get().banks.find((b) => !b.from && b.title === title)?.id);
        // 沒提到的（例如重新匯入 Excel）沿用原本那份的年級、科目與來源
        const { grade, subject, copied, private: hidden } = get().banks.find((b) => b.id === same) ?? {};
        const saved: SavedBank = { grade, subject, copied, private: hidden, ...more, id: same ?? crypto.randomUUID(), title, questions, off, updatedAt: Date.now() };
        set({ banks: [saved, ...get().banks.filter((b) => b.id !== saved.id)] });
        return saved.id;
      },
      removeBank: (id) => {
        noteRemoved("bank", id);
        set({ banks: get().banks.filter((b) => b.id !== id) });
      },
    }),
    { name: "question-banks" },
  ),
);

followOtherTabs(useQuestionLibrary);

/** 複製一份時的名稱：「自然（副本）」「自然（副本 2）」。同名會被當成同一份蓋掉 */
export function copyTitle(title: string, banks: Pick<SavedBank, "title">[]) {
  const taken = new Set(banks.map((b) => b.title));
  let name = `${title}（副本）`;
  for (let n = 2; taken.has(name); n++) name = `${title}（副本 ${n}）`;
  return name;
}

/** 加入別人的題庫，或換成作者的新版；加過的在原位更新。份數上限由呼叫的人先擋 */
export function putJoined({ id, title, questions, grade, subject, code, author, version }: SharedBank) {
  const saved: SavedBank = { id, title, questions, off: [], grade, subject, updatedAt: Date.now(), from: { code, author, version } };
  useQuestionLibrary.setState(({ banks }) => ({ banks: banks.some((b) => b.id === id) ? banks.map((b) => (b.id === id ? saved : b)) : [saved, ...banks] }));
}

/** 勾選要出的題目 */
export const activeQuestions = (bank: Pick<SavedBank, "questions" | "off">) =>
  bank.questions.filter((q) => !bank.off.includes(q.id));

/** 共享時會給別人的題目：作者勾選要出的，全部停用就是全部。檢查姓名、比對內容、公開、用代碼打開都要用這一份 */
export function sharedQuestions(bank: Pick<SavedBank, "questions" | "off">) {
  const active = activeQuestions(bank);
  return active.length ? active : bank.questions;
}

/** 單元選用的題庫；被刪掉或不存在就回到內建 */
export const findBank = (banks: SavedBank[], id: string | null) =>
  banks.find((b) => b.id === id) ?? null;

export const useSelectedBank = (id: string | null) =>
  useQuestionLibrary((s) => findBank(s.banks, id));

/**
 * 舊版各單元只存一份自訂題庫：搬進共用清單，回傳 id 讓單元繼續選它。
 * 單元 store 的 migrate 呼叫；共用清單先 import 先 hydrate，這裡寫進去不會被蓋掉。
 */
export function adoptLegacyBank(id: string, title: string, questions: Question[] | undefined) {
  if (!questions?.length) return null;
  const { banks } = useQuestionLibrary.getState();
  if (!banks.some((b) => b.id === id)) {
    useQuestionLibrary.setState({
      banks: [...banks, { id, title, questions, off: [], updatedAt: Date.now() }],
    });
  }
  return id;
}

/** 題目內容的指紋：只看出題的內容，id、沒填的難度這些不算 */
export function fingerprint(questions: Question[]) {
  const text = JSON.stringify(questions.map((q) => [q.type, q.text.trim(), (q.options ?? []).map((o) => o.trim()), q.answer.trim(), q.difficulty ?? "normal", q.explanation ?? ""]));
  // 兩條 FNV-1a 併成 64 位元：只用來看有沒有改過，不是防偽造
  let [a, b] = [0x811c9dc5, 0x1000193];
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193) >>> 0;
    b = Math.imul(b ^ text.charCodeAt(i), 0x85ebca6b) >>> 0;
  }
  return a.toString(36) + b.toString(36);
}

// 分享連結解碼時題目 id 會重編，比內容不比 id
const content = (questions: Question[]) => JSON.stringify(questions.map((q) => ({ ...q, id: "" })));
const sameQuestions = (a: Question[], b: Question[]) => content(a) === content(b);

/**
 * 分享連結帶來的題庫存進清單並回傳 id 讓單元選它；連結用示範題庫時回 null。
 * 不用 saveBank 的同名覆蓋：老師自己的同名題庫不能被別人的連結蓋掉，撞名就另存「名稱（分享）」；
 * 同一份題目已經在清單裡（同一條連結再開）就選回那份，不再多存；連結只帶勾選的題目，
 * 所以先比對方正在出的題，比不到但全部題目相同時把停用的勾回來，照分享者的勾選出題。
 */
export function receiveSharedBank(bank: Question[] | null, title?: string) {
  if (!bank) return null;
  const { banks, saveBank } = useQuestionLibrary.getState();
  // 分享連結的題目不會變，不能選到會跟著作者更新的那種
  const own = banks.filter((b) => !b.from);
  const known = own.find((b) => sameQuestions(activeQuestions(b), bank));
  if (known) return known.id;
  const whole = own.find((b) => sameQuestions(b.questions, bank));
  if (whole) return saveBank({ ...whole, off: [] });
  const base = title || "分享的題庫";
  const taken = new Set(banks.map((b) => b.title));
  let name = base;
  for (let n = 1; taken.has(name); n++) name = `${base}（分享${n === 1 ? "" : ` ${n}`}）`;
  return saveBank({ title: name, questions: bank, off: [], copied: fingerprint(bank) });
}
