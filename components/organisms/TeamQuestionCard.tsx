"use client";

import type { ComponentProps, ReactNode } from "react";
import { QuestionText } from "@/components/atoms/QuestionText";
import { ReleaseButton } from "@/components/atoms/ReleaseButton";
import { Button } from "@/components/atoms/shadcn/button";
import { SpokenOption } from "@/components/organisms/SpokenOption";
import { ANSWER_CONTENT, ANSWER_GRID, answerTextClass } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { Check, X } from "lucide-react";

export type TeamSide = "red" | "blue";

export const SIDE_COLOR: Record<TeamSide, string> = { red: "text-brand-red", blue: "text-brand-blue" };
export const SIDE_BORDER: Record<TeamSide, string> = { red: "border-brand-red", blue: "border-brand-blue" };
export const SIDE_BG: Record<TeamSide, string> = { red: "bg-brand-red", blue: "bg-brand-blue" };

/** 玩家自訂顏色上的字：淺色底用墨色，深色底用紙色 */
const inkOn = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.21 * r + 0.72 * g + 0.07 * b > 0.3 ? "var(--ink)" : "var(--paper)";
};
const fillOf = (color?: string) => (color ? { backgroundColor: color, color: inkOn(color) } : undefined);
const LETTERS = ["A", "B", "C", "D", "E", "F"];

/**
 * 所有出題遊戲共用的題目框：粗隊色外框，隊名與狀態標籤卡在上緣。內容放 TeamReady、TeamMessage 或 TeamQuestion。
 * 尺寸用 cqw，外層舞台要有 `@container`。
 */
export function TeamQuestionCard({
  side,
  color,
  name,
  hideName = false,
  badge,
  aside,
  className,
  children,
  ...props
}: Omit<ComponentProps<"section">, "aria-label"> & {
  side: TeamSide;
  /** 不分紅藍隊的遊戲（大富翁玩家）給 #rrggbb，蓋掉隊色 */
  color?: string;
  name: string;
  /** 只有一隊時不用標隊名，名稱只留給報讀 */
  hideName?: boolean;
  /** 緊接在隊名右邊，例如城堡耐久 */
  badge?: ReactNode;
  /** 上緣最右邊，例如連對進度 */
  aside?: ReactNode;
}) {
  return (
    <section
      aria-label={`${name}題目`}
      className={cn(
        "relative mt-5 flex min-h-0 flex-col rounded-[clamp(1rem,1.6cqw,1.75rem)] border-[clamp(3px,0.35cqw,6px)] bg-card px-4 pt-6 pb-4 md:mt-[1.4cqw] md:px-[1.4cqw] md:pt-[1.8cqw] md:pb-[1.2cqw]",
        SIDE_BORDER[side],
        className,
      )}
      style={color ? { borderColor: color } : undefined}
      {...props}
    >
      <header className="pointer-events-none absolute inset-x-[1.2cqw] top-0 flex -translate-y-1/2 items-center justify-between gap-[0.8cqw]">
        <span className="flex items-center gap-[0.8cqw]">
          {!hideName && (
            <span className={cn("rounded-full px-[1.3cqw] py-[0.25cqw] font-display text-[clamp(1rem,1.7cqw,1.9rem)] font-extrabold text-paper", SIDE_BG[side])} style={fillOf(color)}>
              {name}
            </span>
          )}
          {badge}
        </span>
        {aside}
      </header>
      {children}
    </section>
  );
}

export function TeamReady({ name, ready, onReady }: { name: string; ready: boolean; onReady: () => void }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
      <Button
        size="lg"
        disabled={ready}
        onClick={onReady}
        className="h-auto min-h-14 min-w-40 rounded-full px-[2.5cqw] py-[1.2cqw] text-[clamp(1.1rem,1.7cqw,1.8rem)] transition-transform duration-press ease-out active:scale-[0.97]"
      >
        {ready ? `${name}準備好了 ✓` : `${name}準備好了`}
      </Button>
    </div>
  );
}

export function TeamMessage({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <p className="text-[clamp(1.25rem,2.4cqw,2.6rem)] font-bold text-ink">{title}</p>
      <p className="mt-2 text-[clamp(0.95rem,1.4cqw,1.5rem)] text-muted-foreground">{body}</p>
    </div>
  );
}

/** 題目、作答回饋、選項。答完後正解轉綠、選錯轉紅，回饋那行只講遊戲裡發生什麼事 */
export function TeamQuestion({
  side,
  color,
  name,
  question,
  options,
  hideOptions = false,
  heading: Heading = "p",
  disabled,
  feedback,
  message,
  speak = null,
  next,
  onAnswer,
}: {
  side: TeamSide;
  color?: string;
  name: string;
  question: { id: string; type?: string; text: string; answer?: string; explanation?: string };
  options: string[];
  /** 先看題、倒數完才給選項的遊戲：位置先留著，出現時題目不會跳 */
  hideOptions?: boolean;
  heading?: "p" | "h2";
  disabled: boolean;
  /** choice 是 null：這隊沒作答，對方先答對了 */
  feedback: { correct: boolean; choice: string | null } | null;
  message: string;
  /** 有朗讀的遊戲才給：每個選項右上角多一顆喇叭 */
  speak?: ((text: string) => void) | null;
  /** 老師看完解析自己按下一步的遊戲才給：排在回饋右邊，答對也顯示解析 */
  next?: ReactNode;
  onAnswer: (option: string, pointerActivated: boolean) => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-1 items-center border-b-2 border-dashed border-border pb-2">
        <Heading className="zhuyin-text text-[clamp(1.1rem,1.9cqw,2.2rem)] leading-[1.5] font-bold text-balance text-ink">
          <QuestionText type={question.type} text={question.text} answer={feedback ? question.answer : undefined} />
        </Heading>
      </div>
      <div className="min-h-12 md:min-h-[3cqw]">
        {feedback && (
          <div aria-live="assertive" className="quiz-enter pb-[1cqw]">
            <div className="flex items-center gap-2">
              {feedback.choice === null ? null : feedback.correct ? (
                <Check aria-hidden className="size-5 shrink-0 text-success md:size-[1.8cqw]" strokeWidth={3} />
              ) : (
                <X aria-hidden className="size-5 shrink-0 text-danger md:size-[1.8cqw]" strokeWidth={3} />
              )}
              <p className={cn("text-[clamp(1rem,1.5cqw,1.6rem)] font-bold", feedback.choice === null ? "text-ink" : feedback.correct ? "text-success-ink" : "text-danger-ink")}>
                {message}
              </p>
              {next && <span className="ml-auto">{next}</span>}
            </div>
            {(next || !feedback.correct) && question.explanation && (
              <p className="mt-2 text-[clamp(0.85rem,1.2cqw,1.3rem)] text-muted-foreground">{question.explanation}</p>
            )}
          </div>
        )}
      </div>
      <div className={cn(ANSWER_GRID, "grid-cols-2 gap-[0.8cqw]", hideOptions && "invisible")}>
        {options.map((option, index) => (
          <SpokenOption
            // 帶題目 id：換題就換新按鈕，上一題還按著沒放的手指不會答到下一題
            key={`${question.id}-${index}`}
            option={option}
            speak={speak}
            disabled={disabled}
          >
            <AnswerButton
              side={side}
              color={color}
              letter={LETTERS[index]}
              label={name ? `${name}選 ${option}` : option}
              option={option}
              disabled={disabled}
              state={
                !feedback ? "idle" : option === question.answer ? "answer" : option === feedback.choice ? "wrong" : "rest"
              }
              onAnswer={(pointerActivated) => onAnswer(option, pointerActivated)}
            />
          </SpokenOption>
        ))}
      </div>
    </div>
  );
}

/** 選項按鈕。題目自己排版的單元（時鐘、金錢）直接用這顆 */
export function AnswerButton({
  side,
  color,
  letter,
  label,
  option,
  disabled,
  state,
  onAnswer,
}: {
  side: TeamSide;
  color?: string;
  letter: string;
  label: string;
  option: string;
  disabled: boolean;
  state: "idle" | "answer" | "wrong" | "rest";
  onAnswer: (pointerActivated: boolean) => void;
}) {
  return (
    <ReleaseButton
      disabled={disabled}
      aria-label={label}
      onRelease={onAnswer}
      className={cn(
        // 同心圓角：外框半徑 = 字母塊半徑 + 內距，四邊內距一樣；高度由字母塊撐開（至少 44px）
        "[--pad:clamp(0.5rem,0.6cqw,0.75rem)] [--r:clamp(0.4rem,0.7cqw,0.8rem)]",
        "flex items-center gap-[0.8cqw] rounded-[calc(var(--r)+var(--pad))] p-[var(--pad)] text-left font-bold",
        "transition-[transform,background-color] duration-press ease-out",
        state === "idle" && "bg-ink/[0.06] text-ink hover:bg-brand-yellow/25 data-pressed:bg-brand-yellow/40",
        state === "answer" && "bg-success text-paper",
        state === "wrong" && "quiz-shake bg-danger text-paper",
        state === "rest" && "bg-muted text-muted-foreground opacity-70",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-[clamp(1.75rem,2.6cqw,2.75rem)] shrink-0 place-items-center rounded-[var(--r)] font-display text-[clamp(1rem,1.6cqw,1.7rem)] font-extrabold",
          state === "idle" ? cn(SIDE_BG[side], "text-paper") : "bg-paper/25 text-current",
        )}
        style={state === "idle" ? fillOf(color) : undefined}
      >
        {letter}
      </span>
      <span className={cn(ANSWER_CONTENT, answerTextClass(option, "board"))}>{option}</span>
    </ReleaseButton>
  );
}
