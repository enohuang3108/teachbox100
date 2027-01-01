"use client";

import { DialogDescription } from "@/components/atoms/shadcn/dialog";
import { Input } from "@/components/atoms/shadcn/input";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/atoms/shadcn/radio-group";
import { QuestionBankStep } from "@/components/organisms/QuestionBankStep";
import { StepSetup, type SetupStep } from "@/components/organisms/StepSetup";
import { useFreshBank } from "@/components/organisms/useFreshBank";
import { useFirstBank } from "@/lib/questions/first-bank";
import { DURABILITY_OPTIONS, heartsOf, MIN_QUESTIONS, playableOf } from "@/lib/cannon/game";
import { DEFAULT_NAMES, useCannonStore } from "@/lib/cannon/store";
import { DEFAULT_QUESTIONS } from "@/lib/questions/default-questions";
import { activeQuestions, useSelectedBank } from "@/lib/questions/library";
import {
  DIFFICULTIES,
  DIFFICULTY_CAP_LABEL,
  type Difficulty,
  type Question,
} from "@/lib/questions/types";
import { SELECTED_OPTION } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { useZhuyin } from "@/lib/zhuyin";
import { Accessibility, Library, SlidersHorizontal } from "lucide-react";

/** 要當場判對錯：只出選擇、是非與填空 */
const playableAll = (questions: Question[]) => playableOf(questions, "hard");

export function SetupPanel({
  startLabel,
  onStart,
  cancel,
  note,
  playing,
}: {
  startLabel: string;
  onStart: () => void;
  cancel?: { label: string; onClick: () => void };
  note?: string;
  /** 遊戲中打開的，不給分享 */
  playing: boolean;
}) {
  const {
    bankId, cap, durability, names,
    selectBank, setCap, setDurability, setName,
  } = useCannonStore();
  const zhuyin = useZhuyin("/quiz/cannon");
  const saved = useSelectedBank(bankId);
  const active = saved ? activeQuestions(saved) : DEFAULT_QUESTIONS;
  const playable = playableOf(active, cap);
  const needed = MIN_QUESTIONS;

  const blocker =
    playable.length < needed
      ? playableAll(active).length < needed
        ? `這份題庫只有 ${playableAll(active).length} 題選擇、是非或填空題，至少要 ${needed} 題`
        : `這個難度上限只有 ${playable.length} 題，至少要 ${needed} 題`
      : !names[0].trim() || !names[1].trim()
        ? "兩隊都要有名字"
        : null;

  const steps: SetupStep[] = [
    {
      key: "bank",
      label: "題庫",
      icon: Library,
      summary: `${saved ? saved.title : "示範題庫"} ${playableAll(active).length} 題`,
      done: playable.length >= needed,
      content: (
        <QuestionBankStep
          builtIn={DEFAULT_QUESTIONS}
          playable={playableAll}
          bankId={bankId}
          onSelect={selectBank}
          allowShort={false}
          templateName="城堡戰題庫範本.xlsx"
        />
      ),
    },
    {
      key: "rules",
      label: "遊戲設定",
      icon: SlidersHorizontal,
      summary: `城堡耐久 ${durability}`,
      content: (
        <section className="space-y-6">
          <header>
            <h3 className="text-h3 text-ink">怎麼開砲？</h3>
            <DialogDescription className="mt-1">
              答對就開砲，對方城堡耐久扣 1；連續答對的第三發是強化彈，一次扣 2。答錯不扣耐久，等三秒換題。
            </DialogDescription>
          </header>

          <div className="space-y-2">
            <Field
              label="城堡耐久（兩隊相同）"
              value={String(durability)}
              onChange={(value) => setDurability(Number(value))}
              options={DURABILITY_OPTIONS.map((option) => ({ value: String(option), label: String(option) }))}
            />
            <p className="text-sm text-muted-foreground">{heartHint(durability)}</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {([0, 1] as const).map((index) => (
              <label key={index} className="space-y-1.5">
                <span className="text-sm font-semibold text-ink">{index === 0 ? "左邊（紅）" : "右邊（藍）"}</span>
                <Input
                  value={names[index]}
                  maxLength={12}
                  onChange={(event) => setName(index, event.target.value)}
                  placeholder={DEFAULT_NAMES[index]}
                />
              </label>
            ))}
          </div>

          <Field
            label="難度上限"
            value={cap}
            onChange={(value) => setCap(value as Difficulty)}
            options={DIFFICULTIES.map((difficulty) => ({
              value: difficulty,
              label: DIFFICULTY_CAP_LABEL[difficulty],
            }))}
          />
        </section>
      ),
    },
    {
      // 兩隊題目不同，不朗讀；輔助只剩 StepSetup 接在後面的注音開關
      key: "assist",
      label: "輔助",
      icon: Accessibility,
      summary: zhuyin ? "注音" : "不標注音",
      content: (
        <header>
          <h3 className="text-h3 text-ink">需要哪些輔助？</h3>
        </header>
      ),
    },
  ];

  useFirstBank({ game: "quiz-cannon", bankId, playing, playable: playableAll, onSelect: selectBank });
  const start = useFreshBank({ bankId, resuming: playing && !cancel, blocker, startLabel, onStart });

  return (
    <StepSetup
      title="城堡戰設定"
      zhuyinStepKey="assist"
      zhuyinPosition="after"
      steps={steps}
      tabs
      {...start}
      cancel={cancel}
      note={note}
      share={playing ? undefined : {
        unit: "quiz-cannon",
        bankId: saved?.id ?? null,
        setup: {
          bank: saved ? activeQuestions(saved) : null,
          title: saved?.title,
          cap,
          durability,
          names,
        },
      }}
    />
  );
}

const PIECE = { 1: "一整顆", 2: "半顆", 4: "四分之一顆" } as Record<number, string>;

function heartHint(durability: number) {
  const { hearts, per } = heartsOf(durability);
  return `${hearts} 顆愛心，被打中一次少${PIECE[per] ?? "一塊"}`;
}

function Field({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-ink">{label}</p>
      <RadioGroup value={value} onValueChange={onChange} className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="group" htmlFor={`${label}-${option.value}`}>
            <span
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 transition-colors duration-hover",
                SELECTED_OPTION,
              )}
            >
              <RadioGroupItem value={option.value} id={`${label}-${option.value}`} />
              <span className="text-sm font-medium">{option.label}</span>
            </span>
          </label>
        ))}
      </RadioGroup>
    </div>
  );
}
