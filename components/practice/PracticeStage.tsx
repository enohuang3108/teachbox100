"use client";

import { TeamQuestionCard } from "@/components/organisms/TeamQuestionCard";
import { Button } from "@/components/atoms/shadcn/button";
import { FeedbackOverlay } from "@/components/ultimate-password/FeedbackOverlay";
import { cn } from "@/lib/utils";
import { useInsets } from "@/lib/hooks/useInsets";
import { useState, type ReactNode } from "react";
import type { Practice } from "./usePractice";
import type { WorldProps } from "./Spots";

/** 交給 world 的：鏡頭要讓開多少、現在是設定頁還是練習中 */
export type StageView = Pick<WorldProps, "shot" | "insets" | "cheer" | "onFail">;

/**
 * 練習單元的舞台：首頁那個世界裡的一塊地鋪滿螢幕，題目框在下緣，主角剛好框在題目框上面那一塊。
 * 3D 的畫布伺服器 HTML 裡就要有（引擎不等 React 就先畫），所以舞台不擋 hydrate；只有教具等瀏覽器端。
 * children 是同一題的 DOM 教具：平常看不見（讀螢幕器與測試用），畫不出 3D 時就換它上場。
 * 它那一塊是 size container，裡面的尺寸用 cqw／cqh。舞台一定要有固定高度（h-svh），只給 min-height 的話 cqh 會是 0。
 */
export function PracticeStage({
  practice: { hydrated, started, feedback },
  world,
  tools,
  card,
  className,
  children,
}: {
  practice: Practice;
  world: (view: StageView) => ReactNode;
  /** 老師用的調整工具，開始後才出現，排在右邊圓鈕的下面 */
  tools?: ReactNode;
  /** 題目框，開始後才出現 */
  card: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  const [zone, insets] = useInsets();
  const [flat, setFlat] = useState(false);
  return (
    <div
      data-practice-stage
      data-flat={flat || undefined}
      className={cn(
        "@container relative isolate flex h-svh min-h-fit w-full flex-col overflow-clip bg-[#f8f3e8] md:min-h-[32rem] [#game-stage:fullscreen_&]:h-dvh",
        // 手機的設定頁只有設定卡
        !started && "max-md:hidden",
        className,
      )}
    >
      {!flat && world({ shot: started ? "play" : "setup", insets, cheer: feedback?.kind === "correct", onFail: () => setFlat(true) })}
      <div
        ref={zone}
        aria-hidden={flat || started ? undefined : true}
        className={cn(
          // *:h-auto：教具由格子撐滿，不靠 h-full
          "pointer-events-none grid min-h-[19rem] flex-1 [container-type:size] *:h-auto! *:min-h-0 *:min-w-0 md:min-h-0",
          started
            ? cn(tools ? "mr-17 ml-3" : "mx-3", "mt-[calc(env(safe-area-inset-top)+4rem)] md:mx-[4.75rem] md:mt-5")
            : "md:mt-24 md:mr-[calc(var(--setup-w)+2rem)] md:mb-36 md:ml-4",
          flat ? "pointer-events-auto" : "opacity-0",
        )}
      >
        {hydrated && children}
      </div>
      {started && tools && (
        <div className="absolute top-[calc(env(safe-area-inset-top)+4rem)] right-2 z-10 flex h-[17rem] w-13 flex-col items-center md:top-[15.5rem] md:right-4 md:bottom-4 md:h-auto">
          {tools}
        </div>
      )}
      {started && (
        <div
          inert={feedback !== null}
          className="pointer-events-none relative flex shrink-0 justify-center p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] *:pointer-events-auto md:px-[5.5rem] md:pt-2 md:pb-[1.4cqw]"
        >
          {card}
        </div>
      )}
      {/* 紙膠帶貼在題目框上：上面的主角、歡呼的人和羊都看得到 */}
      {feedback && (
        <FeedbackOverlay
          feedback={feedback}
          className="items-end rounded-none bg-transparent pb-[calc(env(safe-area-inset-bottom)+3rem)] md:pb-[3.4cqw] [&_.password-tape]:gap-0 [&_.password-tape]:py-[max(1rem,1.5cqw)] [&_.password-tape>span:first-child]:text-[clamp(2rem,4cqw,4.6rem)] [&_.password-tape>span:last-child]:text-[clamp(1.1rem,1.9cqw,2.2rem)]"
        />
      )}
    </div>
  );
}

/** 練習的題目框：題目一行，下面是作答；「換一題」與「提示」卡在上緣 */
export function PracticeCard({
  question,
  hint,
  onSkip,
  submit,
  children,
  className,
}: {
  question: string;
  /** 不揭曉答案的提醒，按「提示」才出現在題目下面 */
  hint?: string;
  onSkip: () => void;
  /** 按下去就算作答的單元（選擇題）不給 */
  submit?: { label: string; disabled: boolean; onSubmit: (pointerActivated: boolean) => void };
  children: ReactNode;
  className?: string;
}) {
  const [hinted, setHinted] = useState(false);
  const pill =
    "text-ink bg-card border-brand-blue pointer-events-auto min-h-10 rounded-full border-[clamp(2px,0.3cqw,5px)] px-4 py-1 text-[clamp(0.95rem,1.25cqw,1.4rem)] font-bold transition-[background-color,transform] duration-press ease-out hover:bg-secondary active:scale-[0.97]";
  return (
    <TeamQuestionCard
      side="blue"
      name="練習"
      hideName
      className={cn("w-full max-w-5xl text-left shadow-md", className)}
      badge={
        hint && (
          <button type="button" aria-expanded={hinted} className={cn(pill, hinted && "bg-secondary")} onClick={() => setHinted(!hinted)}>
            提示
          </button>
        )
      }
      aside={
        <button
          type="button"
          className={pill}
          onClick={() => {
            setHinted(false);
            onSkip();
          }}
        >
          換一題
        </button>
      }
    >
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 pb-[0.8cqw]">
        <h2 className="zhuyin-text text-[clamp(1.25rem,2cqw,2.3rem)] leading-[1.5] font-bold text-balance text-ink">{question}</h2>
        {hint && hinted && <p className="text-ink-soft text-[clamp(1rem,1.4cqw,1.5rem)] font-bold">{hint}</p>}
      </div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-[1.6cqw]">
        <div className="min-w-0 flex-1">{children}</div>
        {submit && (
          <Button
            size="lg"
            disabled={submit.disabled}
            onClick={(event) => submit.onSubmit(event.detail !== 0)}
            className="h-auto min-h-14 shrink-0 rounded-full px-[2.6cqw] py-[1cqw] text-[clamp(1.2rem,1.8cqw,2rem)] font-bold transition-transform duration-press ease-out active:scale-[0.97]"
          >
            {submit.label}
          </Button>
        )}
      </div>
    </TeamQuestionCard>
  );
}
