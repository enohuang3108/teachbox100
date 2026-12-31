"use client";

import { pages } from "@/app/pages.config";
import { STAGE_COLORS } from "@/components/home/stage";
import { Pill } from "@/components/my/Pill";
import { getUnitIllustrationSrc } from "@/lib/unit-illustration";
import Image from "next/image";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/atoms/shadcn/dialog";
import { Input } from "@/components/atoms/shadcn/input";
import { lessonFull, MAX_LESSONS, MAX_LESSON_TITLE, sameContent, sameNamed, useLessonLibrary, type Lesson, type LessonDraft } from "@/lib/lessons/library";
import { AskUpdate } from "@/components/atoms/ConfirmDialog";
import { publish } from "@/lib/lessons/publish";
import { lessonDraft } from "@/lib/lessons/setup";
import { bytesOf, MAX_ITEM_BYTES } from "@/lib/library/items";
import { reportFull } from "@/lib/library/space-report";
import { useSyncState } from "@/lib/library/state";
import type { ShareConfig, ShareUnit } from "@/lib/share/units";
import { track } from "@/lib/track";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

const NO_ROOM = "這台裝置的空間不夠，這次沒有存。先到「我的教材」刪掉用不到的課程，已經存好的都還在";

const noRoom = () => {
  reportFull("lesson");
  return NO_ROOM;
};

/** 伺服器收不下的一份會讓整個帳號都不能同步，存之前先擋；多留的是 id 與時間 */
export const draftProblem = (draft: LessonDraft) =>
  bytesOf(draft) + 200 <= MAX_ITEM_BYTES ? null : draft.unit === "memory" ? "圖片過大，請減少照片再存" : "內容過大，請減少一些再存";

/** 骰子、計時器這些頁面沒有題庫與名單，同步還沒開始：存了課程就叫它開始 */
const keepSynced = () => {
  if (useSyncState.getState().user) void import("@/lib/library/sync").then((m) => m.watch()).catch(() => {});
};

/** 課程取名字的視窗：設定卡存一堂課、「我的教材」改名共用。按了才掛載 */
export function LessonNameDialog({ unit, heading, description, initial, check, submit, onSave, onClose }: {
  /** 哪個單元：放它的封面，看得出是哪一堂 */
  unit: ShareUnit;
  heading: string;
  description: string;
  initial: string;
  /** 打字時就看：這個名字存進去會怎樣，或為什麼不能存 */
  check: (title: string) => { note?: string; error?: string };
  submit: (title: string) => string;
  /** 沒存成回原因 */
  onSave: (title: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const id = useId();
  const { note, error } = check(title);
  const problem = failed ?? error;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent style={{ backgroundColor: STAGE_COLORS[0] }} className="max-h-[94dvh] max-w-md gap-4 overflow-y-auto rounded-3xl p-5 max-sm:w-[calc(100%-2rem)] sm:p-6">
        <DialogTitle className="text-h2 text-ink">{heading}</DialogTitle>
        <div className="bg-sand flex flex-col items-center rounded-2xl px-4 pt-3 pb-4">
          <Image src={getUnitIllustrationSrc(pages[unit])} alt="" width={208} height={156} className="h-[min(9.75rem,24dvh)] w-auto" />
          <p className="text-ink mt-1 font-extrabold">{pages[unit].title}</p>
        </div>
        <DialogDescription className="sr-only">{description}</DialogDescription>
        <form
          className="space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            // portal 出來的表單，送出事件仍會往設定卡冒泡
            event.stopPropagation();
            if (busy || error || !title.trim()) return;
            setBusy(true);
            setFailed(await onSave(title.trim()));
            setBusy(false);
          }}
        >
          <div className="space-y-1.5">
            <label htmlFor={id} className="text-ink text-sm font-semibold">
              課程名稱
            </label>
            <Input
              id={id}
              value={title}
              maxLength={MAX_LESSON_TITLE}
              placeholder="例如：三年二班數學"
              autoComplete="off"
              aria-invalid={!!problem}
              aria-describedby={`${id}-note`}
              onChange={(e) => {
                setTitle(e.target.value);
                setFailed(null);
              }}
              className="bg-paper h-12 rounded-xl px-4 text-base font-bold"
            />
            <p id={`${id}-note`} aria-live="polite" className={cn("min-h-6 text-sm leading-[1.7]", problem ? "text-danger-ink" : "text-muted-foreground")}>
              {problem ?? note}
            </p>
          </div>
          <Pill type="submit" className="w-full sm:max-w-none" disabled={busy || !title.trim() || !!error}>
            {busy ? "存檔中…" : submit(title)}
          </Pill>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** 比這大的（很多照片的翻牌）每改一下就重壓一次會卡，只認剛剛存的那一份 */
const BIG = 200_000;
/** 現在的設定是不是已經有一模一樣的一堂。改了任何一欄就不是；刪掉那堂課也不是。存好時叫 mark */
export function useLessonSaved(config?: ShareConfig) {
  const lessons = useLessonLibrary((s) => s.lessons);
  const some = !!config && lessons.some((l) => l.unit === config.unit);
  /** 現在這份設定壓好的樣子；壓縮是非同步的，還沒好就先當成沒存過 */
  const [draft, setDraft] = useState<Awaited<ReturnType<typeof lessonDraft>>>(null);
  // 設定卡每次重畫都給新的物件，看內容有沒有變才重壓
  const key = some ? JSON.stringify(config) : "";
  const [marked, setMarked] = useState<{ key: string; id: string } | null>(null);
  const big = key.length > BIG;
  const latest = useRef(config);
  useEffect(() => {
    latest.current = config;
  });
  useEffect(() => {
    if (!key || big) return;
    let alive = true;
    const timer = setTimeout(() => void lessonDraft(latest.current!, "").then((made) => alive && setDraft(made), () => {}), 150);
    return () => {
      alive = false;
      clearTimeout(timer);
      setDraft(null);
    };
  }, [key, big]);
  return {
    saved: big ? marked?.key === key && lessons.some((l) => l.id === marked.id) : some && !!draft && !!sameContent(lessons, draft),
    mark: (id: string) => setMarked({ key: JSON.stringify(config), id }),
  };
}

/** 設定卡「儲存課程」。名字跟這個單元存過的一樣就是更新那一堂課 */
export function SaveLessonDialog({ config, onSaved, onClose }: { config: ShareConfig; onSaved: (id: string) => void; onClose: () => void }) {
  const { lessons, opened, saveLesson } = useLessonLibrary();
  const router = useRouter();
  // 取打開那一刻的設定
  const [snapshot] = useState(config);
  const { unit } = snapshot;
  /** 存好了，正在問要不要給別人看 */
  const [asking, setAsking] = useState<string | null>(null);
  const last = lessons.find((g) => g.id === opened[unit]);
  const target = (title: string) => (last && last.title === title.trim() ? last : sameNamed(lessons, unit, title));

  const save = async (title: string) => {
    const draft = await lessonDraft(snapshot, title).catch(() => null);
    if (!draft) return "這份設定存不起來，請檢查每一欄再試一次";
    const old = target(title);
    const problem = draftProblem(draft);
    if (problem) return problem;
    const id = old?.id ?? crypto.randomUUID();
    if (!saveLesson({ ...draft, id })) return noRoom();
    onSaved(id);
    track("save-lesson", { unit });
    keepSynced();
    toast.success(old ? `已更新「${title}」` : `已儲存「${title}」`, { duration: 6_000, action: { label: "看課程", onClick: () => router.push("/my/lessons") } });
    if (useSyncState.getState().links?.[id]) setAsking(id);
    else onClose();
    return null;
  };
  const update = async (id: string) => {
    onClose();
    const lesson = useLessonLibrary.getState().lessons.find((l) => l.id === id);
    try {
      if (lesson) await publish(lesson, unit);
      toast.success("別人看到的已經是新內容");
    } catch {
      toast.error("連結沒有更新，請到「我的教材」按「更新分享內容」");
    }
  };

  if (asking) return <AskUpdate where="這堂課正在分享，拿到連結的人會看到。先不要的話，之後到「我的教材」按「更新分享內容」。" onLater={onClose} onUpdate={() => void update(asking)} />;
  return (
    <LessonNameDialog
      unit={unit}
      heading="儲存課程"
      description="記住現在的設定，上課從「我的教材」打開。"
      initial={last?.title ?? ""}
      submit={(title) => (target(title) ? "更新" : "儲存")}
      check={(title) => {
        if (title.trim() && target(title)) return { note: "這堂課存過了，會換成現在的設定。" };
        if (lessonFull(lessons)) return { error: `課程最多 ${MAX_LESSONS} 堂，先到「我的教材」刪掉用不到的` };
        return { note: snapshot.bankId ? "之後改了題庫，這堂課會用新的題目。" : undefined };
      }}
      onSave={save}
      onClose={onClose}
    />
  );
}

/** 改名的規則：清單的視窗與分享視窗裡的鉛筆共用。沒存成回原因 */
export function useRename(lesson: Lesson) {
  const { lessons, saveLesson } = useLessonLibrary();
  return {
    problem: (title: string) => {
      const same = sameNamed(lessons, lesson.unit, title);
      return same && same.id !== lesson.id ? `已經有「${title.trim()}」了，換一個名稱` : null;
    },
    rename: (title: string) => {
      // 開著視窗時可能同步到新的內容，拿現在的那份改
      const now = useLessonLibrary.getState().lessons.find((g) => g.id === lesson.id) ?? lesson;
      if (title !== now.title && !saveLesson({ ...now, title })) return noRoom();
      keepSynced();
      return null;
    },
  };
}

export function RenameLessonDialog({ lesson, onClose }: { lesson: Lesson; onClose: () => void }) {
  const { problem, rename } = useRename(lesson);
  return (
    <LessonNameDialog
      unit={lesson.unit as ShareUnit}
      heading="改名"
      description="設定和題庫都不變。"
      initial={lesson.title}
      submit={() => "儲存"}
      check={(title) => ({ error: problem(title) ?? undefined })}
      onSave={async (title) => {
        const failed = rename(title);
        if (!failed) onClose();
        return failed;
      }}
      onClose={onClose}
    />
  );
}
