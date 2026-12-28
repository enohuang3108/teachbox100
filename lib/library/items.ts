import { MAX_BANKS, type SavedBank } from "@/lib/questions/library";
import { DIFFICULTIES, type Question } from "@/lib/questions/types";
import { isBankCode, JOINED, type Sharing } from "./bank-code";
import type { SyncUser } from "./state";
import { MAX_ROSTERS, rosterError, type Roster } from "@/lib/rosters/library";

/** 會同步的兩種東西。伺服器與瀏覽器共用這一份 */
export type Kind = "bank" | "roster";
export type Item = SavedBank | Roster;
export const LIMITS: Record<Kind, number> = { bank: MAX_BANKS, roster: MAX_ROSTERS };
/** 一份的大小上限；100 題約 25 KB */
export const MAX_ITEM_BYTES = 256_000;

/** data 是 null 代表刪除 */
export interface Change {
  kind: Kind;
  id: string;
  updatedAt: number;
  data: Item | null;
}
export interface SyncRequest {
  /** 這些改動是誰的；伺服器比對登入的人，不同就不收。null 只用來問「現在登入的是誰」，不能帶改動 */
  userId: string | null;
  cursor: number;
  changes: Change[];
}
export interface SyncResponse {
  user: SyncUser;
  items: Change[];
  cursor: number;
  /** 一次放不完，用新的 cursor 再要一次 */
  more: boolean;
  /** 超過份數上限、沒收下的 */
  rejected: string[];
  /** 自己的題庫各自的代碼 */
  sharing: Sharing;
}
export const keyOf = ({ kind, id }: Pick<Change, "kind" | "id">) => `${kind}:${id}`;

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string";
const isTexts = (v: unknown): v is string[] => Array.isArray(v) && v.every(isText);
const isTime = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;

function isQuestion(v: unknown): v is Question {
  if (!isObject(v) || !isText(v.id) || !isText(v.text) || !v.text || !isText(v.answer)) return false;
  if (v.explanation !== undefined && !isText(v.explanation)) return false;
  if (v.difficulty !== undefined && !DIFFICULTIES.includes(v.difficulty as never)) return false;
  if (v.type === "choice") return isTexts(v.options) && v.options.includes(v.answer);
  return v.type === "short" || (v.type === "boolean" && (v.answer === "是" || v.answer === "否"));
}
const isSource = (v: unknown) => isObject(v) && isBankCode(v.code) && isText(v.author) && v.author.length <= 40 && isTime(v.version) && (v.closed === undefined || typeof v.closed === "boolean");
export const isBank = (v: unknown): v is SavedBank =>
  isObject(v) && isText(v.id) && isText(v.title) && isTime(v.updatedAt) && isTexts(v.off) && Array.isArray(v.questions) && v.questions.length > 0 && v.questions.every(isQuestion) &&
  (v.from === undefined || (v.id.startsWith(JOINED) && isSource(v.from)));
export const isRoster = (v: unknown): v is Roster =>
  isObject(v) && isText(v.id) && isText(v.title) && isTime(v.updatedAt) && isTexts(v.names) && rosterError({ title: v.title, names: v.names }) === null;

function isChange(v: unknown): v is Change {
  if (!isObject(v) || (v.kind !== "bank" && v.kind !== "roster") || !isText(v.id) || !v.id || v.id.length > 64 || !isTime(v.updatedAt)) return false;
  if (v.data === null) return true;
  return (v.kind === "bank" ? isBank(v.data) : isRoster(v.data)) && (v.data as Item).id === v.id && (v.data as Item).updatedAt === v.updatedAt;
}

/** 內容是別人的瀏覽器送來的，一筆不對就整包不收 */
export const isSyncRequest = (v: unknown): v is SyncRequest =>
  isObject(v) && isTime(v.cursor) && Array.isArray(v.changes) && v.changes.length <= 200 && v.changes.every(isChange) &&
  // 同一份重複出現會讓份數算錯
  new Set(v.changes.map(keyOf)).size === v.changes.length &&
  (isText(v.userId) || (v.userId === null && v.changes.length === 0));
