import { isShareUnit, type ShareUnit } from "@/lib/share/units";
import { newer, useSyncState } from "@/lib/library/state";
import { useQuestionLibrary } from "@/lib/questions/library";
import { track } from "@/lib/track";
import { toast } from "sonner";
import { useLessonLibrary, type Lesson } from "./library";
import { basisOf, isStale, openLink, sameSetup } from "./link";
import { lostNotice, openLesson } from "./setup";

/** 把這堂課現在的內容放上它的連結：沒分享過就打開，分享過就換內容、網址不變 */
export async function publish(lesson: Lesson, unit: ShareUnit) {
  const { banks } = useQuestionLibrary.getState();
  const opened = await openLesson(unit, lesson, banks);
  if (!opened) throw new Error("unreadable");
  if (opened.lost !== null) toast.warning(lostNotice(opened.lost), { duration: 8_000 });
  const fresh = !useSyncState.getState().links?.[lesson.id];
  await openLink(lesson, opened.config, basisOf(lesson, banks.find((b) => b.id === lesson.bank?.id)));
  if (fresh) track("share", { unit });
}

/** 分享中、用到這份題庫的課程 */
export function linkedLessons(bankId?: string) {
  const { user, links } = useSyncState.getState();
  return bankId && user ? useLessonLibrary.getState().lessons.filter((lesson) => lesson.bank?.id === bankId && links?.[lesson.id]) : [];
}

/**
 * 題庫改了：用到它的課程連結都換成新的題目。一堂失敗不影響後面的，沒換到的在清單上還有更新的按鈕。
 * 課程的名單或設定也改過、還沒給別人看的（held）不動：老師沒說要把那些也送出去
 */
export async function publishLessons(bankId: string) {
  const out = { failed: 0, held: 0 };
  for (const lesson of linkedLessons(bankId)) {
    const basis = useSyncState.getState().links?.[lesson.id]?.basis ?? "";
    const bank = useQuestionLibrary.getState().banks.find((b) => b.id === bankId);
    if (!isStale(basis, lesson, bank)) continue;
    if (!sameSetup(basis, lesson, bank)) out.held++;
    else if (isShareUnit(lesson.unit)) await publish(lesson, lesson.unit).catch(() => out.failed++);
  }
  return out;
}

/** 把現在的題庫給別人看，用到它的課程連結一起換。沒成功的，清單上更新的按鈕還在 */
export async function updateBank(id: string) {
  // 記號拿掉就是「給別人看」：跟著同步送上去，伺服器才換
  useQuestionLibrary.setState((s) => ({ banks: s.banks.map((b) => (b.id === id && b.behind ? { ...b, behind: undefined, updatedAt: newer(b.updatedAt) } : b)) }));
  try {
    const { stored } = await import("@/lib/library/sync");
    if (!(await stored(id))) throw new Error("not stored");
    const { failed, held } = await publishLessons(id);
    if (failed) throw new Error("some links failed");
    toast.success("別人看到的已經是新內容", { position: "top-center", description: held > 0 && `有 ${held} 堂課的設定也改過，要到「課程」另外更新。` });
  } catch {
    toast.error("還有沒更新到的，請到「我的教材」再更新一次");
  }
}
