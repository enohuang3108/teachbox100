import type { LessonLinks } from "@/lib/library/items";
import { useSyncState } from "@/lib/library/state";
import { activeQuestions, type SavedBank } from "@/lib/questions/library";
import { encodeFor, prepareFor, type ShareConfig, type SetupOf, type ShareUnit } from "@/lib/share/units";
import { mark } from "@/lib/text-mark";
import type { Lesson } from "./library";

/** 課程自己的設定（名單、規則、選哪份題庫）的指紋 */
const setupMark = (lesson: Lesson, bank?: SavedBank) => mark(JSON.stringify([lesson.unit, lesson.setup, bank?.id]));
/**
 * 分享的是課程與題庫的哪一版：跟連結記的不同，就是分享之後改過。前半是設定、後半是題目。
 * 只看打開連結會不同的內容：課程改名、題庫沒改就重存都不算
 */
export const basisOf = (lesson: Lesson, bank?: SavedBank) => `${setupMark(lesson, bank)}.${bank ? mark(JSON.stringify([bank.title, activeQuestions(bank).map((q) => ({ ...q, id: "" }))])) : ""}`;
/** 2026-12-30 以前記的沒有分兩半，題庫看的是時間 */
const isOld = (basis: string) => !basis.includes(".");
/** 分享之後改過 */
export const isStale = (basis: string, lesson: Lesson, bank?: SavedBank) => basis !== (isOld(basis) ? mark(JSON.stringify([lesson.unit, lesson.setup, bank?.id, bank?.updatedAt])) : basisOf(lesson, bank));
/** 連結上的設定是不是現在這一份；題目另外看。舊的分不出來，當作一樣 */
export const sameSetup = (basis: string, lesson: Lesson, bank?: SavedBank) => isOld(basis) || basis.split(".")[0] === setupMark(lesson, bank);

/** message 是狀態碼。wait 只有 429 有：幾秒後可以再試，0 是今天的量用完了 */
export class LinkError extends Error {
  constructor(message: string, readonly wait?: number) {
    super(message);
  }
}

async function send(method: "POST" | "DELETE", body: object) {
  const userId = useSyncState.getState().user?.id;
  const res = await fetch("/api/library/links", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId, ...body }), signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new LinkError(String(res.status), res.status === 429 ? ((await res.json().catch(() => null)) as { wait?: number } | null)?.wait : undefined);
  useSyncState.setState({ links: (await res.json()) as LessonLinks });
}

/** 打開分享，或把連結的內容換成現在的。課程要先存進帳號，伺服器才認得 */
export async function openLink(lesson: Lesson, { unit, setup }: ShareConfig, basis: string) {
  const { stored } = await import("@/lib/library/sync");
  if (!(await stored(lesson.id, "lesson"))) throw new Error("not stored");
  const hash = await encodeFor(unit, (await prepareFor(unit, setup as never)) as SetupOf<ShareUnit> as never);
  await send("POST", { lessonId: lesson.id, unit, hash, basis });
}
export const closeLink = (lessonId: string) => send("DELETE", { lessonId });
