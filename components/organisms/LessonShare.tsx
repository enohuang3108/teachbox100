"use client";

import { pages } from "@/app/pages.config";
import { ConfirmDialog } from "@/components/atoms/ConfirmDialog";
import { AccessMenu, LESSON_LEVELS } from "@/components/my/AccessMenu";
import { LinkCard, SHARED_OUT, tooOften, type LinkState } from "@/components/organisms/LinkCard";
import { draftProblem, useRename } from "@/components/organisms/SaveLessonDialog";
import { LinkError, basisOf, closeLink, openLink } from "@/lib/lessons/link";
import { freeTitle, lessonFull, sameContent, useLessonLibrary, type Lesson } from "@/lib/lessons/library";
import { lessonDraft, lostNotice, openLesson } from "@/lib/lessons/setup";
import { useSync, useSyncState } from "@/lib/library/state";
import { useQuestionLibrary } from "@/lib/questions/library";
import { usesBank, type ShareConfig, type ShareUnit } from "@/lib/share/units";
import { track } from "@/lib/track";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const tooLarge = (unit: ShareUnit) => (unit === "memory" ? "圖片過大，請減少照片再分享" : "內容過大，請減少題目再分享");
const problemOf = (error: unknown, unit: ShareUnit, failed: string) =>
  ({
    "413": tooLarge(unit),
    "401": "登入過期了，請重新登入再試一次",
    "409": "這個分頁的帳號換過了，請重新整理再試一次",
    "429": error instanceof LinkError && error.wait ? `分享太頻繁，請 ${error.wait} 秒後再試` : SHARED_OUT,
    unreadable: "這堂課讀不出來，沒辦法分享",
  })[(error as Error).message] ?? failed;

/** 把這堂課現在的內容放上它的連結：沒分享過就打開，分享過就換內容、網址不變 */
async function publish(lesson: Lesson, unit: ShareUnit) {
  const { banks } = useQuestionLibrary.getState();
  const opened = await openLesson(unit, lesson, banks);
  if (!opened) throw new Error("unreadable");
  if (opened.lost !== null) toast.warning(lostNotice(opened.lost), { duration: 8_000 });
  const fresh = !useSyncState.getState().links?.[lesson.id];
  await openLink(lesson, opened.config, basisOf(lesson, banks.find((b) => b.id === lesson.bank?.id)));
  if (fresh) track("share", { unit });
}

/** 一堂課的連結（登入後）：現在的狀態、打開或更新、停止 */
export function useLessonLink(lesson: Lesson, unit: ShareUnit) {
  const link = useSyncState((s) => s.links?.[lesson.id]);
  const bank = useQuestionLibrary((s) => s.banks.find((b) => b.id === lesson.bank?.id));
  const [saving, setSaving] = useState(false);
  const run = async (act: () => Promise<void>, failed: string) => {
    setSaving(true);
    try {
      await act();
      return true;
    } catch (error) {
      toast.error(problemOf(error, unit, failed));
      return false;
    } finally {
      setSaving(false);
    }
  };
  return {
    link,
    bank,
    saving,
    /** 分享之後課程或題庫改過 */
    stale: !!link && link.basis !== basisOf(lesson, bank),
    save: () => run(() => publish(lesson, unit), link ? "連結沒有更新，請檢查網路再試一次" : "沒有分享，請檢查網路再試一次"),
    stop: () => run(() => closeLink(lesson.id), "還在分享，請檢查網路再試一次"),
  };
}

/** 分享視窗裡這堂課是哪個遊戲、哪份題庫（沒有是示範題庫）；不出題的單元沒有題庫那一列 */
export const lessonFacts = (unit: ShareUnit, bank?: string) => [{ label: "遊戲", value: pages[unit].title }, ...(usesBank(unit) ? [{ label: "題庫", value: bank ?? "示範題庫" }] : [])];

export function StopSharing({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  return (
    <ConfirmDialog
      open
      title="要停止分享嗎？"
      description="拿到連結的人馬上打不開。之後再打開，會是新的連結。"
      cancel="取消"
      confirm="停止分享"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

/** 分享中的一堂課：QR code、連結、改名、更新、分享開關。課程清單與遊戲設定都開這一個 */
export function LessonShareCard({ lesson, unit, onClose }: { lesson: Lesson; unit: ShareUnit; onClose: () => void }) {
  const { link, bank, saving, stale, save, stop } = useLessonLink(lesson, unit);
  const rename = useRename(lesson);
  const [stopping, setStopping] = useState(false);
  if (stopping) return <StopSharing onCancel={() => setStopping(false)} onConfirm={() => void stop().then((ok) => (ok ? onClose() : setStopping(false)))} />;
  if (!link) return null;
  return (
    <LinkCard
      title={lesson.title}
      note={stale ? "內容改過了，別人看到的還是舊的。" : undefined}
      facts={lessonFacts(unit, bank?.title ?? lesson.bank?.title)}
      qr="課程的 QR code"
      link={{ state: "ok", url: `${location.origin}/s/${link.id}` }}
      rename={rename}
      busy={saving}
      onUpdate={stale ? () => void save() : undefined}
      access={<AccessMenu name={lesson.title} level="link" levels={LESSON_LEVELS} busy={saving} onPick={() => setStopping(true)} />}
      onClose={onClose}
    />
  );
}

/** 找得到一模一樣的就用那一堂；沒有就存成新的，不動老師原本的課與已經傳出去的連結。內容有問題回原因，放不下回 null */
async function keep(config: ShareConfig): Promise<Lesson | string | null> {
  const draft = await lessonDraft(config, "").catch(() => null);
  if (!draft) return "這份設定存不起來，請檢查每一欄再試一次";
  const { lessons, opened, saveLesson } = useLessonLibrary.getState();
  const same = sameContent(lessons, draft, opened[draft.unit]);
  if (same) return same;
  if (lessonFull(lessons)) return null;
  const problem = draftProblem(draft);
  if (problem) return problem;
  const id = crypto.randomUUID();
  if (!saveLesson({ ...draft, id, title: freeTitle(lessons, draft.unit, pages[config.unit].title, new Date()) })) return null;
  return useLessonLibrary.getState().lessons.find((l) => l.id === id)!;
}

/** 登入後在遊戲設定按「分享課程」：自動存成一堂課，直接給那堂課的連結。課程滿了、登入過期時叫 onCopy，改給沒登入那種連結 */
export function ShareAsLesson({ share, onCopy, onClose }: { share: ShareConfig; onCopy: () => void; onClose: () => void }) {
  // 取打開那一刻的設定；視窗開著時設定不會變
  const [snapshot] = useState(share);
  const [id, setId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState<Extract<LinkState, { state: "failed" }> | null>(null);
  const [ready, setReady] = useState(false);
  // 開發模式的 effect 會跑兩次：同一次嘗試只做一次，不然會存成兩堂
  const started = useRef(-1);
  const lesson = useLessonLibrary((s) => s.lessons.find((l) => l.id === id));
  const { unit } = snapshot;

  useEffect(() => {
    if (started.current === attempt) return;
    started.current = attempt;
    void (async () => {
      const kept = await keep(snapshot);
      if (!kept) return onCopy();
      if (typeof kept === "string") return setFailed({ state: "failed", reason: kept, retry: false });
      setId(kept.id);
      try {
        // 分享過的不自動換內容：題庫改過的話，視窗會請老師自己按更新
        if (!useSyncState.getState().links?.[kept.id]) await publish(kept, unit);
        setReady(true);
      } catch (error) {
        if (useSync.getState().status === "expired") return onCopy();
        const reason = problemOf(error, unit, "沒有分享，請檢查網路再試一次");
        setFailed(error instanceof LinkError && error.wait ? tooOften(error.wait) : { state: "failed", reason, retry: reason !== SHARED_OUT && (error as Error).message !== "413" });
      }
    })();
  }, [attempt, snapshot, unit, onCopy]);

  if (ready && lesson) return <LessonShareCard lesson={lesson} unit={unit} onClose={onClose} />;
  return (
    <LinkCard
      title={lesson?.title ?? pages[unit].title}
      facts={lessonFacts(unit, lesson?.bank?.title)}
      qr="課程的 QR code"
      link={failed ?? { state: "loading" }}
      onRetry={() => {
        setFailed(null);
        setAttempt((n) => n + 1);
      }}
      onClose={onClose}
    />
  );
}
