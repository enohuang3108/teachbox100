import { isTheme, type ThemeKey } from "@/components/home/theme-key";
import { MAX_LESSONS, MAX_LESSON_TITLE, type Lesson } from "@/lib/lessons/library";
import { MAX_BANKS, type SavedBank } from "@/lib/questions/library";
import { SHARE_KEY } from "@/lib/share/codec";
import { DIFFICULTIES, type Question } from "@/lib/questions/types";
import { isAssist, type Assist } from "./assist";
import { isBankCode, JOINED, type Sharing } from "./bank-code";
import { isGrade, isSubject } from "./public";
import type { SyncUser } from "./state";
import { MAX_ROSTERS, rosterError, type Roster } from "@/lib/rosters/library";

/** 會同步的三種東西。伺服器與瀏覽器共用這一份 */
export type Kind = "bank" | "roster" | "lesson";
export type Item = SavedBank | Roster | Lesson;
export const LIMITS: Record<Kind, number> = { bank: MAX_BANKS, roster: MAX_ROSTERS, lesson: MAX_LESSONS };
/** 一份的大小上限；100 題約 25 KB */
export const MAX_ITEM_BYTES = 256_000;
/** 中文一個字 3 bytes，用字數算會差三倍 */
export const bytesOf = (data: unknown) => new TextEncoder().encode(JSON.stringify(data)).length;
/** 一個帳號全部加起來；放滿 50 堂翻牌照片約 12 MB */
export const MAX_ACCOUNT_BYTES = 20_000_000;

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
  /** 這台裝置上每份題庫玩過幾次（累計），一次同步只有第一包帶 */
  plays?: DevicePlays;
  /** 老師在這台換過、還沒告訴雲端的場景配色 */
  theme?: ThemeKey;
  /** 老師在這台改過、還沒告訴雲端的預設輔助設定 */
  assist?: Assist;
}
export interface DevicePlays {
  device: string;
  counts: Record<string, number>;
}
/** 課程 id → 分享連結。basis 是分享那一刻的課程與題庫，跟現在不同就可以更新 */
export type LessonLinks = Record<string, { id: string; basis: string }>;
export interface SyncResponse {
  user: SyncUser;
  items: Change[];
  cursor: number;
  /** 一次放不完，用新的 cursor 再要一次 */
  more: boolean;
  /** 超過份數上限、沒收下的 */
  rejected: string[];
  /** 加入的題庫被管理者下架、剛從帳號拿掉的 */
  takenDown?: string[];
  /** 自己的題庫各自的代碼 */
  sharing: Sharing;
  /** 自己的課程各自的分享連結 */
  links?: LessonLinks;
  /** 帳號記得的場景配色；沒選過是 null */
  theme?: ThemeKey | null;
  /** 帳號記得的預設輔助設定；沒設過是 null */
  assist?: Assist | null;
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
  if (v.type === "choice" || v.type === "blank") return isTexts(v.options) && v.options.includes(v.answer);
  return v.type === "short" || (v.type === "boolean" && (v.answer === "是" || v.answer === "否"));
}
const isSource = (v: unknown) => isObject(v) && isBankCode(v.code) && isText(v.author) && v.author.length <= 40 && isTime(v.version) && (v.closed === undefined || typeof v.closed === "boolean");
export const isBank = (v: unknown): v is SavedBank =>
  isObject(v) && isText(v.id) && isText(v.title) && isTime(v.updatedAt) && isTexts(v.off) && Array.isArray(v.questions) && v.questions.length > 0 && v.questions.every(isQuestion) &&
  (v.grade === undefined || isGrade(v.grade)) && (v.subject === undefined || isSubject(v.subject)) && (v.copied === undefined || (isText(v.copied) && v.copied.length <= 32)) &&
  (v.private === undefined || v.private === true) && (v.behind === undefined || v.behind === true) &&
  (v.from === undefined || (v.id.startsWith(JOINED) && isSource(v.from)));
export const isRoster = (v: unknown): v is Roster =>
  isObject(v) && isText(v.id) && isText(v.title) && isTime(v.updatedAt) && isTexts(v.names) && rosterError({ title: v.title, names: v.names }) === null;
/** 只看外形；設定讀不讀得出來要解壓縮，伺服器另外用 isReadable 查 */
export const isLesson = (v: unknown): v is Lesson =>
  isObject(v) && v.v === 1 && isText(v.id) && isText(v.title) && v.title.trim() !== "" && v.title.length <= MAX_LESSON_TITLE && isTime(v.updatedAt) && isText(v.unit) && isText(v.setup) && v.setup.startsWith(SHARE_KEY) &&
  (v.bank === null || (isObject(v.bank) && isText(v.bank.id) && v.bank.id.length <= 64 && isText(v.bank.title)));
const CHECK: Record<Kind, (v: unknown) => boolean> = { bank: isBank, roster: isRoster, lesson: isLesson };

function isChange(v: unknown): v is Change {
  if (!isObject(v) || !isText(v.kind) || !Object.hasOwn(CHECK, v.kind) || !isText(v.id) || !v.id || v.id.length > 64 || !isTime(v.updatedAt)) return false;
  if (v.data === null) return true;
  return CHECK[v.kind as Kind](v.data) && (v.data as Item).id === v.id && (v.data as Item).updatedAt === v.updatedAt;
}

/** 一台裝置一份最多算幾次：只有自己看得到，但也不收離譜的數字 */
export const MAX_PLAYS = 10_000;
const isPlays = (v: unknown): v is DevicePlays =>
  isObject(v) && isText(v.device) && /^[\w-]{8,64}$/.test(v.device) && isObject(v.counts) && Object.keys(v.counts).length <= MAX_BANKS &&
  Object.entries(v.counts).every(([id, n]) => id.length <= 64 && Number.isInteger(n) && (n as number) > 0 && (n as number) <= MAX_PLAYS);

/** 內容是別人的瀏覽器送來的，一筆不對就整包不收 */
export const isSyncRequest = (v: unknown): v is SyncRequest =>
  isObject(v) && isTime(v.cursor) && Array.isArray(v.changes) && v.changes.length <= 200 && v.changes.every(isChange) &&
  // 每一堂伺服器都要解壓縮檢查
  v.changes.filter((c) => (c as Change).kind === "lesson" && (c as Change).data).length <= MAX_LESSONS &&
  // 同一份重複出現會讓份數算錯
  new Set(v.changes.map(keyOf)).size === v.changes.length &&
  (v.plays === undefined || isPlays(v.plays)) &&
  (v.theme === undefined || isTheme(v.theme)) &&
  (v.assist === undefined || isAssist(v.assist)) &&
  (isText(v.userId) || (v.userId === null && v.changes.length === 0 && v.plays === undefined && v.theme === undefined && v.assist === undefined));
