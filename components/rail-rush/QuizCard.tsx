"use client";

import { logAnswer } from "@/lib/questions/review";
import { useEffect, useRef, useState } from "react";
import { TeamQuestion, TeamQuestionCard } from "@/components/organisms/TeamQuestionCard";
import { useSound } from "@/lib/hooks/useSound";
import { useOptionReading, useQuestionReading } from "@/lib/questions/reading";
import type { Question } from "@/lib/questions/types";
import type { Obstacle } from "@/lib/rail-rush/game";
import { optionsOf } from "@/lib/territory/rules";
import { cn } from "@/lib/utils";

/** 答錯停久一點，全班看得完正確答案 */
const FEEDBACK_MS = { correct: 1000, wrong: 2500 };

/** 點了樹或石頭先答一題，題目框和城堡戰同款、浮在場景下緣；火車照開，回饋播完才回報對錯 */
export function QuizCard({
  kind,
  question,
  sound,
  covered,
  onDone,
}: {
  /** 點的是樹還是石頭，畫在卡片右上角 */
  kind: Obstacle["kind"];
  question: Question;
  sound: boolean;
  /** 暫停或有視窗蓋在上面時，先停止朗讀與答題回饋 */
  covered: boolean;
  onDone: (correct: boolean) => void;
}) {
  const sfx = useSound();
  const card = useRef<HTMLElement>(null);
  const [feedback, setFeedback] = useState<{ correct: boolean; choice: string } | null>(null);
  const reading = useQuestionReading(feedback ? null : question, question.text, sound && !covered);
  const speak = useOptionReading(feedback ? null : question, sound && !covered);

  useEffect(() => card.current?.focus(), []);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!feedback || covered) return;
    const id = window.setTimeout(() => done.current(feedback.correct), FEEDBACK_MS[feedback.correct ? "correct" : "wrong"]);
    return () => window.clearTimeout(id);
  }, [covered, feedback]);

  // 樹石壓在題目右上角：只在正下方那行字會被蓋到時，往上移剛好不碰到的距離
  useEffect(() => {
    const art = card.current?.querySelector("img");
    const text = card.current?.querySelector("p.zhuyin-text");
    if (!art || !text?.parentElement) return;
    const fit = () => {
      art.style.translate = "";
      const box = art.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(text);
      const under = [...range.getClientRects()].filter((line) => line.right > box.left).map((line) => line.top);
      art.style.translate = `0 ${Math.min(0, Math.min(...under) - 4 - box.bottom)}px`;
    };
    const observer = new ResizeObserver(fit);
    [art, text, text.parentElement].forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [question]);

  const answer = (choice: string) => {
    const correct = choice === question.answer;
    if (sound) (correct ? sfx.playCorrectSound : sfx.playWrongSound)();
    logAnswer("rail-rush", question, { choice, correct });
    setFeedback({ correct, choice });
  };

  return (
    <div inert={covered} className="@container absolute inset-x-0 bottom-0 z-10 max-h-full overflow-y-auto max-md:max-h-[calc(100%-env(safe-area-inset-top)-4rem)]">
      <div className="p-3 pt-12 md:p-[1.4cqw] md:pt-[max(3.25rem,5.5cqw)]">
        <TeamQuestionCard
          ref={card}
          role="dialog"
          tabIndex={-1}
          side="red"
          name="全班"
          hideName
          aside={
            // 正中央壓在卡片上緣的紅線；下面有字會碰到時才往上讓（見上面的 effect）
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/images/rail-rush/${kind}.webp`} alt="" className="h-[clamp(4.5rem,8cqw,9rem)]" />
          }
          className={cn(
            "mx-auto shadow-[0_0.6cqw_1.6cqw_rgb(0_0_0/0.22)] outline-none md:min-h-[22cqw] md:w-[60cqw]",
            "[&_p.zhuyin-text]:text-pretty",
            // 朗讀完才能作答，先變淡
            reading && "[&_button]:opacity-50",
          )}
        >
          <TeamQuestion
            side="red"
            name="全班"
            question={question}
            options={optionsOf(question)}
            disabled={reading || feedback !== null}
            feedback={feedback}
            message={feedback?.correct ? "答對了！" : "答錯了，再點一次換一題"}
            speak={speak}
            onAnswer={answer}
          />
        </TeamQuestionCard>
      </div>
    </div>
  );
}
