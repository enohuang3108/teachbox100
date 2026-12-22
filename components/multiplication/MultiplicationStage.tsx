"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { AnswerButton, TeamQuestionCard } from "@/components/organisms/TeamQuestionCard";
import { verdict } from "@/lib/math/multiplication";
import { useInsets } from "@/lib/hooks/useInsets";
import { ANSWER_GRID, REPLAY_BTN } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { useMemo, useState } from "react";
import { AnswerDots, AnswerLog } from "./AnswerLog";
import { FarmWorld } from "./FarmWorld";
import type { Engine } from "@/components/practice/Spots";
import { DEMO_ROWS, demoTable } from "./opening";
import { FinishCelebration } from "./FinishCelebration";
import type { QuizRound } from "./useQuiz";

/** 九九乘法的舞台：牧場鋪滿整個畫面，羊的排列框在題目框上面那一塊；做完換成結算 */
export function MultiplicationStage({
  Engine,
  quiz,
  started,
  sound,
  tables,
  showArray,
  onSettings,
}: {
  Engine: Engine;
  quiz: QuizRound;
  started: boolean;
  sound: boolean;
  /** 設定頁選到的乘法表，拿中間那一段示範 */
  tables: number[];
  /** 用羊排出每排幾隻、有幾排 */
  showArray: boolean;
  onSettings: () => void;
}) {
  const { round, question, picked, history, finished, correct } = quiz;
  const [zone, insets] = useInsets();
  // 畫不出 3D 時換成平面的圓點排列
  const [flat, setFlat] = useState(false);
  const playing = started && !finished;
  const a = (started && question?.a) || demoTable(tables);
  const b = (started && question?.b) || DEMO_ROWS;
  const view = useMemo(() => ({ a, b, show: showArray, live: !playing }), [a, b, showArray, playing]);
  return (
    <div
      data-flat={flat || undefined}
      className={cn(
        "@container relative isolate flex h-svh min-h-fit w-full flex-col overflow-clip bg-[#f8f3e8] md:min-h-[32rem] [#game-stage:fullscreen_&]:h-dvh",
        // 手機的設定頁只有設定卡
        !started && "max-md:hidden",
      )}
    >
      {!flat && (
        <FarmWorld
          Engine={Engine}
          view={view}
          shot={playing ? "play" : "setup"}
          insets={insets}
          cheer={picked !== null && picked === question?.answer}
          onFail={() => setFlat(true)}
        />
      )}
      <div
        ref={zone}
        className={cn(
          "pointer-events-none [container-type:size]",
          playing && "mx-3 mt-[calc(env(safe-area-inset-top)+7rem)] min-h-[17rem] flex-1 md:mx-[4.75rem] md:mt-5 md:min-h-0",
          !started && "min-h-[19rem] flex-1 md:mt-24 md:mr-[calc(var(--setup-w)+2rem)] md:mb-36 md:ml-4 md:min-h-0",
          // 結算時跟設定頁一樣，牧場在左、結果在右；手機只看得到結果
          finished && "absolute top-16 right-[39rem] bottom-10 left-4 max-lg:hidden",
          !flat && "opacity-0",
        )}
      >
        {showArray && <DotArray a={a} b={b} />}
      </div>

      {started && finished && (
        <div className="relative grid flex-1 place-items-center px-3 pt-28 pb-6 md:px-20 md:py-5 lg:justify-items-end">
          <div className="bg-card border-border flex w-full max-w-lg flex-col rounded-3xl border p-5 shadow-md md:max-h-[calc(100svh-2.5rem)] md:p-7">
            <div className="flex flex-col items-center gap-[clamp(0.75rem,2.2svh,1.25rem)] text-center">
              <FinishCelebration correct={correct} count={round.count} sound={sound} />
              <p className="text-ink-soft text-body-lg text-balance">{verdict(correct, round.count)}</p>
              <div className="relative z-10 flex flex-wrap justify-center gap-3">
                <Button variant="outline" className={cn(REPLAY_BTN, "max-md:h-12 max-md:px-6 max-md:text-lg")} onClick={onSettings}>
                  改設定
                </Button>
                <Button className={cn(REPLAY_BTN, "max-md:h-12 max-md:px-6 max-md:text-lg")} onClick={() => quiz.start(round)}>
                  再練一輪
                </Button>
              </div>
            </div>
            <aside aria-label="作答紀錄" className="border-border mt-[clamp(1rem,2.6svh,1.75rem)] flex min-h-0 flex-1 flex-col border-t pt-4">
              <h2 className="text-h3 text-ink">作答紀錄</h2>
              <AnswerLog history={history} className="mt-1 min-h-0 md:-mr-3 md:[mask-image:linear-gradient(#000_calc(100%-2.5rem),transparent)] md:pr-3 md:pb-8" />
            </aside>
          </div>
        </div>
      )}

      {playing && question && (
        <div className="relative flex shrink-0 justify-center p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] md:px-[5.5rem] md:pt-2 md:pb-[1.4cqw]">
          <TeamQuestionCard
            side="blue"
            name="九九乘法"
            hideName
            aside={<AnswerDots history={history} count={round.count} />}
            // 字級跟著舞台寬度放大，框也要一起，算式才不會疊到選項
            className="w-full max-w-[max(64rem,71cqw)] shadow-md"
          >
            {/* key 換掉整塊，換題的淡入才會重播 */}
            <div
              key={history.length - (picked === null ? 0 : 1)}
              className="quiz-enter grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-[2cqw]"
            >
              {/* 算式是主角，教室後排也要看得到；作答後把答案補進算式 */}
              <p
                aria-live="polite"
                className="zhuyin-text font-display text-ink text-center text-[clamp(3.5rem,6.6cqw,8.5rem)] leading-none font-black whitespace-nowrap tabular-nums"
              >
                {question.a} × {question.b} ={" "}
                <span className={cn(picked !== null && "text-success-ink")}>{picked === null ? "?" : question.answer}</span>
              </p>
              {/* 選項只有一兩個數字，整組放大，站在後面也讀得到 */}
              <div className={cn(ANSWER_GRID, "grid-cols-2 gap-[0.8cqw] md:[zoom:1.3]")}>
                {question.options.map((option, i) => (
                  <AnswerButton
                    key={option}
                    side="blue"
                    letter={"ABCD"[i]}
                    label={`${option}`}
                    option={`${option}`}
                    disabled={picked !== null}
                    state={
                      picked === null ? "idle" : option === question.answer ? "answer" : option === picked ? "wrong" : "rest"
                    }
                    onAnswer={() => quiz.answer(option)}
                  />
                ))}
              </div>
            </div>
          </TeamQuestionCard>
        </div>
      )}
    </div>
  );
}

/** 平面的排列圖：沒有 3D 時看得到，平常給讀螢幕器唸。只說每排幾個、有幾排，不說總數 */
function DotArray({ a, b }: { a: number; b: number }) {
  return (
    <div role="img" aria-label={`排列圖：每排 ${a} 隻羊，有 ${b} 排`} className="grid size-full place-content-center gap-[1.4cqmin]">
      <p className="text-ink text-center text-[clamp(1rem,7cqmin,2rem)] leading-tight font-bold">
        每排 {a} 隻，有 {b} 排
      </p>
      <div
        className="grid justify-center gap-[1.6cqmin]"
        style={{ gridTemplateColumns: `repeat(${a}, min(7.2cqh, 8cqw))` }}
      >
        {Array.from({ length: a * b }, (_, i) => (
          <span key={i} className="bg-brand-blue aspect-square rounded-full" />
        ))}
      </div>
    </div>
  );
}
