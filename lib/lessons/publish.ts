import { isShareUnit, type ShareUnit } from "@/lib/share/units";
import { newer, useSyncState } from "@/lib/library/state";
import { useQuestionLibrary } from "@/lib/questions/library";
import { track } from "@/lib/track";
import { toast } from "sonner";
import { useLessonLibrary, type Lesson } from "./library";
import { basisOf, openLink } from "./link";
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

/** 題庫改了：用到它的課程連結都換成新的。一個一個來，次數有上限；沒換到的在清單上還有「更新內容」 */
export async function publishLessons(bankId: string) {
  for (const lesson of linkedLessons(bankId)) if (isShareUnit(lesson.unit)) await publish(lesson, lesson.unit);
}

/** 把現在的題庫給別人看，用到它的課程連結一起換。沒成功的，清單上的「更新內容」還在 */
export async function updateBank(id: string) {
  // 記號拿掉就是「給別人看」：跟著同步送上去，伺服器才換
  useQuestionLibrary.setState((s) => ({ banks: s.banks.map((b) => (b.id === id && b.behind ? { ...b, behind: undefined, updatedAt: newer(b.updatedAt) } : b)) }));
  try {
    const { stored } = await import("@/lib/library/sync");
    if (!(await stored(id))) throw new Error("not stored");
    await publishLessons(id);
    toast.success("別人看到的已經是新內容", { position: "top-center" });
  } catch {
    toast.error("還有沒更新到的，請到「我的教材」按「更新內容」");
  }
}
