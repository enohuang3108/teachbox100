import type { LessonLinks } from "@/lib/library/items";
import { useSyncState } from "@/lib/library/state";
import type { SavedBank } from "@/lib/questions/library";
import { encodeFor, prepareFor, type ShareConfig, type SetupOf, type ShareUnit } from "@/lib/share/units";
import { mark } from "@/lib/text-mark";
import type { Lesson } from "./library";

/** 分享的是課程與題庫的哪一版：跟連結記的不同，就是分享之後改過。只改名字不算 */
export const basisOf = (lesson: Lesson, bank?: SavedBank) => mark(JSON.stringify([lesson.unit, lesson.setup, bank?.id, bank?.updatedAt]));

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
