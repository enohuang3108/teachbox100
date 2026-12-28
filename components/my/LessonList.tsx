"use client";

import { pages } from "@/app/pages.config";
import { Button } from "@/components/atoms/shadcn/button";
import { Input } from "@/components/atoms/shadcn/input";
import { MyPage, Pill, toastRemoved } from "@/components/my/MyPage";
import { RenameLessonDialog } from "@/components/organisms/SaveLessonDialog";
import { ShareDialog } from "@/components/organisms/ShareDialog";
import { LESSON_REF, MAX_LESSONS, useLessonLibrary, type Lesson } from "@/lib/lessons/library";
import { lostNotice, openLesson } from "@/lib/lessons/setup";
import { noteRestored } from "@/lib/library/state";
import { useQuestionLibrary } from "@/lib/questions/library";
import { isShareUnit, sharePath, type ShareConfig } from "@/lib/share/units";
import { getUnitIllustrationSrc } from "@/lib/unit-illustration";
import { Pencil, Search, Share2, Trash2 } from "lucide-react";
import { Link } from "next-view-transitions";
import Image from "next/image";
import { useState } from "react";
import { toast } from "sonner";

const ICON = "text-muted-foreground hover:text-ink hover:bg-sand size-11 shrink-0 rounded-full transition-[background-color,color,transform] duration-hover active:scale-[0.97]";
/** 超過這個數才需要找 */
const SEARCH_FROM = 8;

export function LessonList() {
  const { lessons, removeLesson } = useLessonLibrary();
  const banks = useQuestionLibrary((s) => s.banks);
  const [query, setQuery] = useState("");
  // 改名與分享放同一個 state：同時只會開一個視窗
  const [dialog, setDialog] = useState<{ rename: Lesson } | { share: ShareConfig } | null>(null);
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
    setDialog({ share: opened.config });
  };

  return (
    <>
      <MyPage
        description="備好的課，上課點一下就打開。"
        count={lessons.length}
        max={MAX_LESSONS}
        unit="堂"
        empty={{ image: getUnitIllustrationSrc(pages.monopoly), title: "還沒有課程", text: ["挑一個教具，先把這堂課設定好，", "再按「存成我的課程」。"] }}
        actions={
          <Pill asChild>
            <Link href="/#games">
              <Search className="size-5" aria-hidden />
              找教具
            </Link>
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
              <li key={lesson.id} className="bg-paper ring-ink/10 has-[a:hover]:ring-ink/30 duration-hover rounded-2xl ring-1 transition-shadow sm:flex sm:items-center sm:pr-2">
                <Link
                  href={`${sharePath(unit)}#${LESSON_REF}${lesson.id}`}
                  prefetch={false}
                  aria-label={`打開${lesson.title}`}
                  className="focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-4 rounded-2xl py-3 pr-4 pl-3 outline-none focus-visible:ring-2 max-sm:pb-1 md:pl-4"
                >
                  <Image src={getUnitIllustrationSrc(pages[unit])} alt="" width={96} height={72} className="h-auto w-20 shrink-0 md:w-24" />
                  <span className="min-w-0">
                    <span className="text-h3 line-clamp-2">{lesson.title}</span>
                    <span className="text-caption text-ink-soft mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="text-ink font-bold">{unitTitle}</span>
                      {bank && <span className="line-clamp-1">題庫：{bank.title}</span>}
                      {lesson.bank && !bank && <span className="text-warning-ink">題庫不見了，會用內建題庫</span>}
                    </span>
                  </span>
                </Link>
                <span className="flex justify-end max-sm:px-2 max-sm:pb-1.5">
                  <Button variant="ghost" size="icon" className={ICON} aria-label={`改名${lesson.title}`} onClick={() => setDialog({ rename: lesson })}>
                    <Pencil className="size-5" aria-hidden />
                  </Button>
                  <Button variant="ghost" size="icon" className={ICON} aria-label={`分享${lesson.title}`} onClick={() => void share(lesson)}>
                    <Share2 className="size-5" aria-hidden />
                  </Button>
                  <Button variant="ghost" size="icon" className={ICON} aria-label={`刪除${lesson.title}`} onClick={() => remove(lesson)}>
                    <Trash2 className="size-5" aria-hidden />
                  </Button>
                </span>
              </li>
            );
          })}
        </ul>
      </MyPage>
      {dialog && "rename" in dialog && <RenameLessonDialog lesson={dialog.rename} onClose={() => setDialog(null)} />}
      {dialog && "share" in dialog && <ShareDialog share={dialog.share} onClose={() => setDialog(null)} />}
    </>
  );
}
