import { activeQuestions, findBank, type SavedBank } from "@/lib/questions/library";
import { decodeFor, encodeFor, isShareUnit, prepareFor, questionsIn, withQuestions, type SetupOf, type ShareConfig, type ShareUnit } from "@/lib/share/units";
import type { Lesson, LessonDraft } from "./library";

/** 設定卡現在的設定編成一堂課。編完解回來確認一次：讀不回來的存了也打不開，還會被伺服器整包退回。讀不回來是 null */
export async function lessonDraft(config: ShareConfig, title: string): Promise<LessonDraft | null> {
  const { unit, setup, bankId } = config;
  const ready = (await prepareFor(unit, setup as never)) as SetupOf<ShareUnit>;
  const encoded = await encodeFor(unit, withQuestions(ready, null) as never);
  if (!(await decodeFor(unit, encoded))) return null;
  return { title: title.trim(), unit, setup: encoded, bank: bankId ? { id: bankId, title: questionsIn(setup)?.title ?? "" } : null };
}

/** 內容是別人的瀏覽器送來的：單元要認得、設定要讀得出來，也不能夾帶題目 */
export async function isReadable({ unit, setup }: Pick<Lesson, "unit" | "setup">) {
  if (!isShareUnit(unit)) return false;
  const decoded = await decodeFor(unit, setup);
  return decoded !== null && !questionsIn(decoded)?.questions;
}

/** 打開一堂課：題目用那份題庫現在的內容。題庫不見了改用內建，lost 是它的名稱。讀不出來是 null */
export async function openLesson<K extends ShareUnit>(unit: K, lesson: Lesson, banks: SavedBank[]) {
  const setup = lesson.unit === unit ? await decodeFor(unit, lesson.setup) : null;
  if (!setup) return null;
  const bank = findBank(banks, lesson.bank?.id ?? null);
  const filled = bank ? withQuestions(setup, activeQuestions(bank), bank.title) : setup;
  const bankId = bank?.id ?? null;
  return {
    setup: filled,
    bankId,
    /** 給分享視窗用的同一份 */
    config: { unit, setup: filled, bankId } as unknown as ShareConfig,
    lost: lesson.bank && !bank ? lesson.bank.title : null,
  };
}
export const lostNotice = (title: string) => `找不到題庫「${title}」，先改用示範題庫`;
