import { useQuestionLibrary, type SavedBank } from "@/lib/questions/library";
import { DIFFICULTIES, type Question } from "@/lib/questions/types";
import { rosterError, useRosterLibrary, type Roster } from "@/lib/rosters/library";

/** 換電腦用的備份檔：班級名單與題庫。各工具的玩法設定不放，那些用分享連結 */
export interface Backup {
  app: "teachbox100";
  version: 1;
  rosters: Roster[];
  banks: SavedBank[];
}

export const makeBackup = (): Backup => ({
  app: "teachbox100",
  version: 1,
  rosters: useRosterLibrary.getState().rosters,
  banks: useQuestionLibrary.getState().banks,
});

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string";
const isTexts = (v: unknown): v is string[] => Array.isArray(v) && v.every(isText);

function isQuestion(v: unknown): v is Question {
  if (!isObject(v) || !isText(v.id) || !isText(v.text) || !v.text || !isText(v.answer)) return false;
  if (v.explanation !== undefined && !isText(v.explanation)) return false;
  if (v.difficulty !== undefined && !DIFFICULTIES.includes(v.difficulty as never)) return false;
  if (v.type === "choice") return isTexts(v.options) && v.options.includes(v.answer);
  return v.type === "short" || (v.type === "boolean" && (v.answer === "是" || v.answer === "否"));
}
const isBank = (v: unknown): v is SavedBank =>
  isObject(v) && isText(v.id) && isText(v.title) && typeof v.updatedAt === "number" && isTexts(v.off) && Array.isArray(v.questions) && v.questions.length > 0 && v.questions.every(isQuestion);
const isRoster = (v: unknown): v is Roster =>
  isObject(v) && isText(v.id) && isText(v.title) && typeof v.updatedAt === "number" && isTexts(v.names) && rosterError({ title: v.title, names: v.names }) === null;

/** 檔案是別人給的，任何一筆不對就整份不收，不會只還原一半 */
export function parseBackup(text: string): Backup | null {
  try {
    const data: unknown = JSON.parse(text);
    if (!isObject(data) || data.app !== "teachbox100" || data.version !== 1) return null;
    if (!Array.isArray(data.rosters) || !data.rosters.every(isRoster) || !Array.isArray(data.banks) || !data.banks.every(isBank)) return null;
    return { app: "teachbox100", version: 1, rosters: data.rosters, banks: data.banks };
  } catch {
    return null;
  }
}

/** 併進現有的：同一份留比較新的，這台原本的都不刪；不同份卻同名的改名，兩份都看得到 */
export function mergeById<T extends { id: string; title: string; updatedAt: number }>(mine: T[], theirs: T[]): T[] {
  const merged = [...mine];
  for (const item of theirs) {
    const at = merged.findIndex((one) => one.id === item.id);
    const taken = new Set(merged.filter((_, i) => i !== at).map((one) => one.title));
    let title = item.title;
    for (let n = 1; taken.has(title); n++) title = `${item.title}（備份${n === 1 ? "" : ` ${n}`}）`;
    if (at < 0) merged.push({ ...item, title });
    else if (item.updatedAt > merged[at].updatedAt) merged[at] = { ...item, title };
  }
  return merged;
}

export function restoreBackup({ rosters, banks }: Backup) {
  useRosterLibrary.setState((s) => ({ rosters: mergeById(s.rosters, rosters) }));
  useQuestionLibrary.setState((s) => ({ banks: mergeById(s.banks, banks) }));
}
