"use client";

import { QuestionText } from "@/components/atoms/QuestionText";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/atoms/shadcn/dialog";
import { DIFFICULTY_DOT } from "@/components/organisms/QuestionPreview";
import { DIFFICULTY_LABEL, difficultyOf, type Question } from "@/lib/questions/types";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { useCallback, type ReactNode } from "react";

/** 倒數第幾題出現在畫面上時去拿下一批 */
const EARLY = 10;

/** 只看不改：別人的題庫。要改就另存成自己的，再用 BankEditor */
export function BankViewer({ title, description, notice, questions, total = questions?.length ?? 0, onMore, actions, onClose }: {
  title: string;
  /** 誰出的 */
  description: string;
  notice?: string;
  /** null 是還在拿 */
  questions: Question[] | null;
  /** 全部有幾題；比 questions 多就是還有沒拿的 */
  total?: number;
  /** 快看完手上的了，可以拿下一批 */
  onMore?: () => void;
  actions: ReactNode;
  onClose: () => void;
}) {
  // 還有沒拿的才看；手上的題數變了，要看的那一題也跟著換。上方放寬：一口氣捲過頭的也算看到
  const near = useCallback(
    (item: HTMLLIElement | null) => {
      if (!item || !onMore) return;
      const seen = new IntersectionObserver(([entry]) => entry.isIntersecting && onMore(), { root: item.parentElement, rootMargin: "1000000px 0px 0px" });
      seen.observe(item);
      return () => seen.disconnect();
    },
    [onMore],
  );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[min(860px,94dvh)] max-w-2xl flex-col gap-0 overflow-hidden p-0 sm:rounded-[1.5rem]">
        <header className="border-border border-b px-5 py-4 pr-12 md:px-8">
          <DialogTitle className="text-h3 text-ink">{title}</DialogTitle>
          <DialogDescription className="text-caption mt-1">{description}</DialogDescription>
          {notice && <p className="bg-warning-soft text-warning-ink mt-3 rounded-xl px-4 py-2.5 text-sm">{notice}</p>}
        </header>
        <ol aria-busy={!questions} className="bg-muted/40 min-h-0 space-y-2.5 overflow-y-auto px-5 py-4 md:px-8">
          {!questions && [0, 1, 2, 3].map((i) => <li key={i} aria-hidden className="bg-card border-border h-[4.75rem] list-none rounded-2xl border" />)}
          {questions?.map((q, i) => (
            <li key={q.id} ref={i === questions.length - EARLY ? near : undefined} className="border-border bg-card rounded-2xl border px-4 py-3">
              <p className="text-body text-ink break-words">
                <span className="text-muted-foreground mr-2 tabular-nums">{i + 1}</span>
                <QuestionText type={q.type} text={q.text} />
              </p>
              <p className="text-caption text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 break-words">
                <span className="flex items-center gap-1.5">
                  <span className={cn("size-2 rounded-full", DIFFICULTY_DOT[difficultyOf(q)])} aria-hidden />
                  {DIFFICULTY_LABEL[difficultyOf(q)]}
                </span>
                {(q.options ?? [q.answer]).map((option, k) => (
                  <span key={k} className={cn("flex items-center gap-1", option === q.answer && "text-success-ink font-bold")}>
                    {option === q.answer && <Check className="size-3.5" aria-label="正確答案" />}
                    {option}
                  </span>
                ))}
              </p>
            </li>
          ))}
          {questions && total > questions.length && [0, 1].map((i) => <li key={`more-${i}`} aria-hidden className="bg-card border-border h-[4.75rem] list-none rounded-2xl border" />)}
        </ol>
        <footer className="border-border bg-card flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3 md:px-8">{actions}</footer>
      </DialogContent>
    </Dialog>
  );
}
