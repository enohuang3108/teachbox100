"use client";

import { logAnswer } from "@/lib/questions/review";
import { Button } from "@/components/atoms/shadcn/button";
import { TeamQuestion, TeamQuestionCard } from "@/components/organisms/TeamQuestionCard";
import { useSound } from "@/lib/hooks/useSound";
import { useSfxVolume } from "@/lib/audio";
import type { PendingAction, Player, Question } from "@/lib/monopoly/types";
import { useOptionReading, useQuestionReading } from "@/lib/questions/reading";
import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { SpotlightAvatar } from "./SpotlightAvatar";

type QuestionPending = Extract<NonNullable<PendingAction>, { question: Question }>;

/** 簡答題由老師判斷 */
const JUDGE = ["學生答對", "學生答錯"];
const BOOLEAN = ["是", "否"];

/** 跟城堡戰同一個題目框，放在畫面中下；頭像浮在框上方。層級在圓鈕下面，答題時也能暫停、開設定 */
export function QuestionDialog({
  pending,
  player,
  paused,
  onAnswered,
}: {
  pending: QuestionPending;
  player: Player;
  /** 暫停或開設定：先藏起來、停止朗讀，答到哪留著 */
  paused: boolean;
  onAnswered: (correct: boolean) => void;
}) {
  const { question } = pending;
  const { playCorrectSound, playWrongSound } = useSound();
  const [feedback, setFeedback] = useState<{ correct: boolean; choice: string } | null>(null);
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!paused) card.current?.focus({ preventScroll: true });
  }, [paused]);

  // 跳出題目先唸，唸完才開放作答；音效關掉就不唸
  const muted = useSfxVolume() === 0;
  const live = paused || feedback ? null : question;
  const reading = useQuestionReading(live, question.text, !muted);
  const speak = useOptionReading(live, !muted);

  const title =
    pending.kind === "buyQuestion"
      ? "答對才能購買"
      : pending.kind === "buildQuestion"
        ? "答對才能蓋房"
        : pending.kind === "passStartQuestion"
          ? `起點加碼：答對 +$${pending.rewardRight.toLocaleString()}、答錯 +$${pending.rewardWrong.toLocaleString()}`
          : pending.card.text;

  const judged = question.type === "short";
  const answer = (choice: string) => {
    const correct = judged ? choice === JUDGE[0] : choice === question.answer;
    logAnswer("monopoly", question, { who: player.name, choice, correct });
    setFeedback({ correct, choice });
    (correct ? playCorrectSound : playWrongSound)();
  };

  return (
    <div className={cn("bg-ink/50 animate-in fade-in-0 fixed inset-0 z-(--z-sticky) overflow-y-auto", paused && "invisible")}>
      <div className="@container flex min-h-full flex-col items-center justify-end gap-3 px-3 pt-16 pb-[7svh] md:gap-[1.4cqw] md:px-16">
        <SpotlightAvatar player={player} size={120} />
        <TeamQuestionCard
          ref={card}
          role="dialog"
          tabIndex={-1}
          side="red"
          color={player.color}
          name={player.name}
          aside={
            <span
              className="bg-card text-ink truncate rounded-full border-[clamp(2px,0.3cqw,5px)] px-[1.2cqw] py-[0.25cqw] text-[clamp(0.85rem,1.3cqw,1.5rem)] font-bold max-md:px-2.5"
              style={{ borderColor: player.color }}
            >
              {title}
            </span>
          }
          className={cn("quiz-enter w-full shadow-lg outline-none md:w-[60cqw]", reading && "[&_button]:opacity-50")}
        >
          <TeamQuestion
            side="red"
            color={player.color}
            name={player.name}
            question={{
              ...question,
              // 簡答題沒有選項可以標正解：判對就綠、判錯就紅；判完才亮答案，投影出去學生不會先看到
              answer: judged ? JUDGE[0] : question.answer,
              explanation: question.explanation ?? (judged ? `答案：${question.answer}` : undefined),
            }}
            options={judged ? JUDGE : question.type === "boolean" ? BOOLEAN : (question.options ?? [])}
            disabled={reading || feedback !== null}
            feedback={feedback}
            message={feedback?.correct ? "答對了！" : "答錯了"}
            speak={judged ? null : speak}
            next={
              feedback && (
                <Button size="lg" className="rounded-full" onClick={() => onAnswered(feedback.correct)}>
                  確定
                </Button>
              )
            }
            onAnswer={answer}
          />
        </TeamQuestionCard>
      </div>
    </div>
  );
}
