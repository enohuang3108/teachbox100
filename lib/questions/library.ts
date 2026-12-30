import { create } from "zustand";
import { persist } from "zustand/middleware";
import { followOtherTabs, newer, noteRemoved } from "@/lib/library/state";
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
  /** 年級與科目，公開題庫用來分類；沒填是未分類 */
  grade?: number;
  subject?: string;
  /** 儲存時選了先不給別人看：伺服器把別人看到的那一版留著，等沒有這個記號的版本來才換 */
  behind?: true;
}

/** 老師自己新增的上限，登入後雲端也是這個數。收到分享連結不擋：擋了那場遊戲就沒有題目 */
export const MAX_BANKS = 50;

/** 存這份會不會超過上限；改既有的、同名覆蓋不算新增 */
export const bankOverLimit = (banks: SavedBank[], draft: Pick<BankDraft, "id" | "title">) =>
  banks.length >= MAX_BANKS && !banks.some((b) => b.id === draft.id || (!b.from && b.title === draft.title));

export type BankDraft = Pick<SavedBank, "title" | "questions" | "off" | "grade" | "subject" | "behind"> & { id?: string };

/** 瀏覽器的空間滿了（多半是有照片的翻牌課程佔的） */
export class NoSpaceError extends Error {}

/** 換掉整份清單。放不下就維持原樣、丟 NoSpaceError：不能畫面上有、重新整理就不見 */
function storeBanks(banks: SavedBank[]) {
  const before = useQuestionLibrary.getState().banks;
  try {
    useQuestionLibrary.setState({ banks });
  } catch {
    useQuestionLibrary.setState({ banks: before });
    throw new NoSpaceError();
  }
}

interface QuestionLibrary {
  banks: SavedBank[];
  /** 有 id 改那份；沒有 id 時同名題庫視為同一份，否則加到清單。存完排最上面，回傳 id 給單元選用。放不下丟 NoSpaceError */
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
        const { grade, subject, updatedAt } = get().banks.find((b) => b.id === same) ?? {};
        const saved: SavedBank = { grade, subject, ...more, id: same ?? crypto.randomUUID(), title, questions, off, updatedAt: newer(updatedAt) };
        storeBanks([saved, ...get().banks.filter((b) => b.id !== saved.id)]);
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

/** 新增時跟自己的另一份同名：「社會（1）」「社會（2）」，不蓋掉舊的 */
export function freeBankTitle(title: string, banks: Pick<SavedBank, "title" | "from">[]) {
  const taken = new Set(banks.filter((b) => !b.from).map((b) => b.title));
  let name = title;
  for (let n = 1; taken.has(name); n++) name = `${title}（${n}）`;
  return name;
}

/** 複製一份時的名稱：「自然（副本）」「自然（副本 2）」。同名會被當成同一份蓋掉 */
export function copyTitle(title: string, banks: Pick<SavedBank, "title">[]) {
  const taken = new Set(banks.map((b) => b.title));
  let name = `${title}（副本）`;
  for (let n = 2; taken.has(name); n++) name = `${title}（副本 ${n}）`;
  return name;
}

/** 加入別人的題庫，或換成作者的新版；加過的在原位更新。份數上限由呼叫的人先擋；放不下丟 NoSpaceError */
export function putJoined({ id, title, questions, grade, subject, code, author, version }: SharedBank) {
  const { banks } = useQuestionLibrary.getState();
  const saved: SavedBank = { id, title, questions, off: [], grade, subject, updatedAt: newer(banks.find((b) => b.id === id)?.updatedAt), from: { code, author, version } };
  storeBanks(banks.some((b) => b.id === id) ? banks.map((b) => (b.id === id ? saved : b)) : [saved, ...banks]);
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

// 分享連結解碼時題目 id 會重編，比內容不比 id
const content = (questions: Question[]) => JSON.stringify(questions.map((q) => ({ ...q, id: "" })));
const sameQuestions = (a: Question[], b: Question[]) => content(a) === content(b);

/**
 * 分享連結帶來的題庫存進清單並回傳 id 讓單元選它；連結用示範題庫時回 null。
 * 不用 saveBank 的同名覆蓋：老師自己的同名題庫不能被別人的連結蓋掉，撞名就另存「名稱（分享）」；
 * 同一份題目已經在清單裡（同一條連結再開）就選回那份，不再多存。老師在自己那份停用了幾題的也算同一份，
 * 照他現在的勾選出題：打開連結不能把他停用的題目又勾回來。
 */
export function receiveSharedBank(bank: Question[] | null, title?: string) {
  if (!bank) return null;
  const { banks, saveBank } = useQuestionLibrary.getState();
  // 分享連結的題目不會變，不能選到會跟著作者更新的那種
  const own = banks.filter((b) => !b.from);
  const known = own.find((b) => sameQuestions(activeQuestions(b), bank));
  if (known) return known.id;
  const whole = own.find((b) => sameQuestions(b.questions, bank));
  if (whole) return whole.id;
  const base = title || "分享的題庫";
  const taken = new Set(banks.map((b) => b.title));
  let name = base;
  for (let n = 1; taken.has(name); n++) name = `${base}（分享${n === 1 ? "" : ` ${n}`}）`;
  return saveBank({ title: name, questions: bank, off: [] });
}
