"use client";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/atoms/shadcn/dialog";
import { DIFFICULTY_DOT } from "@/components/organisms/QuestionPreview";
import { DIFFICULTY_LABEL, difficultyOf, type Question } from "@/lib/questions/types";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import type { ReactNode } from "react";

/** 只看不改：別人的題庫。要改就另存成自己的，再用 BankEditor */
export function BankViewer({ title, description, notice, questions, total = questions.length, actions, onClose }: {
  title: string;
  /** 誰出的 */
  description: string;
  notice?: string;
  questions: Question[];
  /** 只給前幾題時，全部有幾題 */
  total?: number;
  actions: ReactNode;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[min(860px,94dvh)] max-w-2xl flex-col gap-0 overflow-hidden p-0 sm:rounded-[1.5rem]">
        <header className="border-border border-b px-5 py-4 pr-12 md:px-8">
          <DialogTitle className="text-h3 text-ink">{title}</DialogTitle>
          <DialogDescription className="text-caption mt-1">{description}</DialogDescription>
          {notice && <p className="bg-warning-soft text-warning-ink mt-3 rounded-xl px-4 py-2.5 text-sm">{notice}</p>}
        </header>
        <ol className="bg-muted/40 min-h-0 space-y-2.5 overflow-y-auto px-5 py-4 md:px-8">
          {questions.map((q, i) => (
            <li key={q.id} className="border-border bg-card rounded-2xl border px-4 py-3">
              <p className="text-body text-ink break-words">
                <span className="text-muted-foreground mr-2 tabular-nums">{i + 1}</span>
                {q.text}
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
          {total > questions.length && <li className="text-caption text-muted-foreground list-none py-2 text-center">還有 {total - questions.length} 題，加入後看得到全部。</li>}
        </ol>
        <footer className="border-border bg-card flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3 md:px-8">{actions}</footer>
      </DialogContent>
    </Dialog>
  );
}
