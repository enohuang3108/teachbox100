"use client";

import { useState } from "react";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { QuestionText } from "@/components/atoms/QuestionText";
import { Button } from "@/components/atoms/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/atoms/shadcn/dialog";
import { missesOf, reviewOrder, useReview, type ReviewItem } from "@/lib/questions/review";
import { useFinished } from "@/lib/track";
import { REPLAY_BTN } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";

const NONE: ReviewItem[] = [];
const PRESS = "transition-transform duration-press ease-out active:scale-[0.97]";

/**
 * 結算畫面的「檢討題目」：先列出這一局的題目，答錯的在前面；點一題換成大畫面講解。
 * 七個出題遊戲的結算都放這顆，所以「玩到結算」也在這裡記。一題都沒答就沒有這顆。
 */
export function AnswerReview({ unit, className }: { unit: string; className?: string }) {
  useFinished(unit);
  const items = reviewOrder(useReview((s) => s.rounds[unit]) ?? NONE);
  /** 正在講解第幾題；null 是清單 */
  const [at, setAt] = useState<number | null>(null);
  if (!items.length) return null;
  const missed = items.filter((item) => missesOf(item) > 0).length;
  const open = at === null ? null : items[at];

  return (
    <Dialog onOpenChange={() => setAt(null)}>
      <DialogTrigger asChild>
        <Button size="lg" variant="outline" className={cn(REPLAY_BTN, className)}>
          檢討題目
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-card flex h-[min(56rem,94dvh)] w-[min(96vw,72rem)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl p-0">
        <header className="border-border flex min-h-16 items-center gap-3 border-b py-3 pr-14 pl-5 md:pl-8">
          {open && (
            <Button variant="outline" className={cn("rounded-full", PRESS)} onClick={() => setAt(null)}>
              <ArrowLeft className="size-4" aria-hidden />
              回清單
            </Button>
          )}
          <DialogTitle className="text-h3 text-ink">{open ? `第 ${at! + 1} / ${items.length} 題` : "檢討題目"}</DialogTitle>
          <DialogDescription className={open ? "sr-only" : "text-ink-soft"}>
            {missed ? `${items.length} 題，答錯過 ${missed} 題` : `${items.length} 題全部答對`}
          </DialogDescription>
        </header>
        {open ? (
          <>
            <Explain key={open.question.id} item={open} />
            <footer className="border-border flex justify-between border-t px-5 py-4 md:px-8">
              <Button size="lg" variant="outline" className={cn("rounded-full", PRESS)} disabled={at === 0} onClick={() => setAt(at! - 1)}>
                <ChevronLeft className="size-5" aria-hidden />
                上一題
              </Button>
              <Button size="lg" className={cn("rounded-full", PRESS)} disabled={at === items.length - 1} onClick={() => setAt(at! + 1)}>
                下一題
                <ChevronRight className="size-5" aria-hidden />
              </Button>
            </footer>
          </>
        ) : (
          <ol className="divide-border min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain">
            {items.map((item, i) => (
              <li key={item.question.id}>
                <button
                  type="button"
                  onClick={() => setAt(i)}
                  className="hover:bg-muted/60 focus-visible:ring-ring duration-hover flex w-full cursor-pointer items-center gap-4 px-5 py-4 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset md:px-8"
                >
                  <Mark right={missesOf(item) === 0} className="size-6" />
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="zhuyin-text text-body-lg text-ink block font-bold"><QuestionText {...item.question} /></span>
                    <span className="text-body text-success-ink block">答案：{item.question.answer}</span>
                    {missesOf(item) > 0 && <span className="text-body text-danger-ink block">{wrongText(item)}</span>}
                  </span>
                  <ChevronRight className="text-ink-soft size-5 shrink-0" aria-hidden />
                </button>
              </li>
            ))}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Mark({ right, className }: { right: boolean; className: string }) {
  const Icon = right ? Check : X;
  return <Icon aria-label={right ? "答對" : "答錯過"} role="img" strokeWidth={3} className={cn("shrink-0", right ? "text-success" : "text-danger", className)} />;
}

/** 簡答題由老師判對錯，沒有選了什麼可以寫 */
const said = (item: ReviewItem, choice: string) => (item.question.type === "short" ? "" : `選「${choice}」`);
const wrongText = (item: ReviewItem) =>
  item.attempts
    .filter((a) => !a.correct)
    .map((a) => `${a.who ?? ""}${said(item, a.choice)}` || "答錯")
    .join("、");

/** 投影講解用的大畫面：正解轉綠，選錯的標紅並寫誰選的 */
function Explain({ item }: { item: ReviewItem }) {
  const { question, attempts } = item;
  const options = question.type === "short" ? [question.answer] : question.type === "boolean" ? ["是", "否"] : (question.options ?? []);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-5 py-6 md:gap-8 md:px-12 md:py-8">
      <p className="zhuyin-text text-ink text-[clamp(1.5rem,3.4vw,3rem)] leading-[1.45] font-bold text-balance"><QuestionText {...question} /></p>
      <ul className={cn("grid gap-3 md:gap-4", options.length > 1 && "md:grid-cols-2")}>
        {options.map((option, i) => {
          const right = option === question.answer;
          const picked = attempts.filter((a) => question.type !== "short" && a.choice === option);
          const who = picked.map((a) => a.who).filter(Boolean).join("、");
          return (
            <li
              key={i}
              className={cn(
                "flex min-h-16 items-center gap-3 rounded-2xl border-2 px-5 py-4",
                right ? "border-success bg-success text-paper" : picked.length ? "border-danger bg-danger-soft text-danger-ink" : "border-border bg-muted/50 text-ink",
              )}
            >
              <span className="zhuyin-text min-w-0 flex-1 text-[clamp(1.15rem,2.2vw,2rem)] leading-[1.4] font-bold">{option}</span>
              {picked.length > 0 && <span className="text-body shrink-0 font-bold">{who || `選了 ${picked.length} 次`}</span>}
              {right && <Check aria-label="正確答案" role="img" strokeWidth={3} className="size-7 shrink-0" />}
            </li>
          );
        })}
      </ul>
      {question.explanation && (
        <p className="zhuyin-text bg-paper-warm text-ink rounded-2xl px-6 py-5 text-[clamp(1.1rem,2vw,1.75rem)] leading-[1.6]">{question.explanation}</p>
      )}
    </div>
  );
}
