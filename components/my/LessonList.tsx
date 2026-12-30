"use client";

import { pages } from "@/app/pages.config";
import { Input } from "@/components/atoms/shadcn/input";
import { ConfirmDialog } from "@/components/atoms/ConfirmDialog";
import { IconButton } from "@/components/atoms/IconButton";
import { OnlyHere } from "@/components/my/AccessMenu";
import { LessonLink } from "@/components/my/LessonLink";
import { MyPage, toastRemoved } from "@/components/my/MyPage";
import { Pill } from "@/components/my/Pill";
import { RenameLessonDialog } from "@/components/organisms/SaveLessonDialog";
import { ShareDialog } from "@/components/organisms/ShareDialog";
import { LESSON_REF, MAX_LESSONS, useLessonLibrary, type Lesson } from "@/lib/lessons/library";
import { lostNotice, openLesson } from "@/lib/lessons/setup";
import type { LessonLinks } from "@/lib/library/items";
import { noteRestored, useSync, useSyncState } from "@/lib/library/state";
import { useQuestionLibrary } from "@/lib/questions/library";
import { isShareUnit, sharePath, usesBank, type ShareConfig } from "@/lib/share/units";
import { getUnitIllustrationSrc } from "@/lib/unit-illustration";
import { Pencil, Search, Share2, Trash2 } from "lucide-react";
import { Link } from "next-view-transitions";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useState } from "react";
import { toast } from "sonner";

/** 按了才載入 */
const FindToolsDialog = dynamic(() => import("@/components/organisms/FindToolsDialog").then((m) => m.FindToolsDialog), { ssr: false });

/** 超過這個數才需要找 */
const SEARCH_FROM = 8;
const NONE: LessonLinks = {};

export function LessonList() {
  const { lessons, removeLesson } = useLessonLibrary();
  const banks = useQuestionLibrary((s) => s.banks);
  const over = useSync((s) => s.over);
  const [query, setQuery] = useState("");
  // 改名與分享放同一個 state：同時只會開一個視窗
  const [dialog, setDialog] = useState<{ rename: Lesson } | { share: ShareConfig; title: string } | { remove: Lesson } | null>(null);
  const [finding, setFinding] = useState(false);
  const signedIn = useSyncState((s) => s.user !== null);
  const links = useSyncState((s) => s.links) ?? NONE;
  const word = lessons.length > SEARCH_FROM ? query.trim().toLowerCase() : "";
  const shown = lessons.flatMap((lesson) => {
    // 網站更新前的舊分頁可能還不認得新單元
    if (!isShareUnit(lesson.unit)) return [];
    const { title } = pages[lesson.unit];
    return `${lesson.title} ${title}`.toLowerCase().includes(word) ? [{ lesson, unit: lesson.unit, unitTitle: title }] : [];
  });

  const remove = (lesson: Lesson) => {
    removeLesson(lesson.id);
    toastRemoved(lesson.title, () => useLessonLibrary.setState((s) => ({ lessons: [noteRestored("lesson", lesson), ...s.lessons] })));
  };
  const share = async (lesson: Lesson) => {
    const opened = isShareUnit(lesson.unit) ? await openLesson(lesson.unit, lesson, banks) : null;
    if (!opened) return void toast.error("這堂課讀不出來，沒辦法分享");
    if (opened.lost !== null) toast.warning(lostNotice(opened.lost), { duration: 8_000 });
    setDialog({ share: opened.config, title: lesson.title });
  };

  return (
    <>
      <MyPage
        what="課程"
        count={lessons.length}
        max={MAX_LESSONS}
        unit="堂"
        empty={{ image: "/images/covers/cutout/lesson-plan.webp", title: "還沒有課程" }}
        actions={
          <Pill onClick={() => setFinding(true)}>
            <Search className="size-5" aria-hidden />
            找教具
          </Pill>
        }
      >
        {lessons.length > SEARCH_FROM && (
          <Input
            type="search"
            aria-label="找課程"
            placeholder="找課程"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="bg-paper ring-ink/15 mb-3 h-12 rounded-full border-0 px-5 text-base ring-1"
          />
        )}
        {shown.length === 0 && <p className="text-body text-ink-soft py-10 text-center">沒有符合「{query.trim()}」的課程。</p>}
        <ul className="space-y-2.5">
          {shown.map(({ lesson, unit, unitTitle }) => {
            const bank = banks.find((b) => b.id === lesson.bank?.id);
            return (
              <li key={lesson.id} className="bg-paper ring-ink/10 has-[a:hover]:ring-ink/30 duration-hover rounded-2xl ring-1 transition-shadow">
                <div className="sm:flex sm:items-center sm:pr-2">
                <Link
                  href={`${sharePath(unit)}#${LESSON_REF}${lesson.id}`}
                  prefetch={false}
                  aria-label={`打開${lesson.title}`}
                  className="focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-4 rounded-2xl py-3 pr-4 pl-3 outline-none focus-visible:ring-2 max-sm:pb-1 md:pl-4"
                >
                  <Image src={getUnitIllustrationSrc(pages[unit])} alt="" width={96} height={72} className="h-auto w-20 shrink-0 md:w-24" />
                  <span className="min-w-0">
                    <span className="text-h3 line-clamp-2">
                      {lesson.title} {over.includes(`lesson:${lesson.id}`) && <OnlyHere />}
                    </span>
                    <span className="text-caption text-ink-soft mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="text-ink font-bold">{unitTitle}</span>
                      {(bank || (usesBank(unit) && !lesson.bank)) && <span className="line-clamp-1">題庫：{bank ? bank.title : "示範題庫"}</span>}
                      {lesson.bank && !bank && <span className="text-warning-ink">題庫不見了，會用示範題庫</span>}
                    </span>
                  </span>
                </Link>
                <span className="flex justify-end max-sm:px-2 max-sm:pb-1.5">
                  <IconButton tip="改名" label={`改名${lesson.title}`} className="size-11" onClick={() => setDialog({ rename: lesson })}>
                    <Pencil className="size-5" aria-hidden />
                  </IconButton>
                  {/* 登入後是下面那一列的開關，收得回來 */}
                  {!signedIn && (
                    <IconButton tip="分享" label={`分享${lesson.title}`} className="size-11" onClick={() => void share(lesson)}>
                      <Share2 className="size-5" aria-hidden />
                    </IconButton>
                  )}
                  <IconButton tip="刪除" label={`刪除${lesson.title}`} className="size-11" onClick={() => (links[lesson.id] ? setDialog({ remove: lesson }) : remove(lesson))}>
                    <Trash2 className="size-5" aria-hidden />
                  </IconButton>
                </span>
                </div>
                {signedIn && <LessonLink lesson={lesson} unit={unit} />}
              </li>
            );
          })}
        </ul>
      </MyPage>
      {finding && <FindToolsDialog onClose={() => setFinding(false)} />}
      {dialog && "rename" in dialog && <RenameLessonDialog lesson={dialog.rename} onClose={() => setDialog(null)} />}
      {dialog && "remove" in dialog && (
        <ConfirmDialog
          open
          title={`要刪除「${dialog.remove.title}」嗎？`}
          description="這堂課正在分享，連結會一起失效，拿到的人就打不開了。"
          cancel="取消"
          confirm="刪除"
          onCancel={() => setDialog(null)}
          onConfirm={() => {
            setDialog(null);
            remove(dialog.remove);
          }}
        />
      )}
      {dialog && "share" in dialog && <ShareDialog share={dialog.share} title={dialog.title} onClose={() => setDialog(null)} />}
    </>
  );
}
