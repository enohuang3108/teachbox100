"use client";

import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/atoms/shadcn/radio-group";
import { QuestionBankStep } from "@/components/organisms/QuestionBankStep";
import { StepSetup, type SetupStep } from "@/components/organisms/StepSetup";
import { useFreshBank } from "@/components/organisms/useFreshBank";
import { useFirstBank } from "@/lib/questions/first-bank";
import { HEART_OPTIONS, MONSTER_OPTIONS, poolsOf } from "@/lib/quest/game";
import { useQuestStore } from "@/lib/quest/store";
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
const playableAll = (questions: Question[]) => questions.filter((question) => question.type !== "short");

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
  const { bankId, cap, monsters, hearts, selectBank, setCap, setMonsters, setHearts } = useQuestStore();
  const zhuyin = useZhuyin("/quiz/quest");
  const saved = useSelectedBank(bankId);
  const active = saved ? activeQuestions(saved) : DEFAULT_QUESTIONS;
  const pools = poolsOf(active, cap);
  const playable = pools.light.length + pools.heavy.length;
  // 題目出完會重洗，所以只要有題就打得完
  const blocker =
    playable === 0
      ? playableAll(active).length === 0
        ? "這份題庫沒有選擇、是非或填空題"
        : "這個難度上限沒有題目，請調高難度上限"
      : null;

  const steps: SetupStep[] = [
    {
      key: "bank",
      label: "題庫",
      icon: Library,
      summary: `${saved ? saved.title : "示範題庫"} ${playableAll(active).length} 題`,
      done: playable > 0,
      content: (
        <QuestionBankStep
          builtIn={DEFAULT_QUESTIONS}
          playable={playableAll}
          bankId={bankId}
          onSelect={selectBank}
          allowShort={false}
          templateName="勇者大冒險題庫範本.xlsx"
        />
      ),
    },
    {
      key: "rules",
      label: "遊戲設定",
      icon: SlidersHorizontal,
      summary: `${monsters} 關＋Boss・${hearts} 顆心`,
      content: (
        <section className="space-y-6">
          <Field
            label="關卡數"
            value={String(monsters)}
            onChange={(value) => setMonsters(Number(value))}
            options={MONSTER_OPTIONS.map((n) => ({ value: String(n), label: `${n} 關` }))}
          />
          <Field
            label="心數"
            value={String(hearts)}
            onChange={(value) => setHearts(Number(value))}
            options={HEART_OPTIONS.map((n) => ({ value: String(n), label: `${n} 顆` }))}
          />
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

  useFirstBank({ game: "quiz-quest", bankId, playing, playable: playableAll, onSelect: selectBank });
  const start = useFreshBank({ bankId, resuming: playing && !cancel, blocker, startLabel, onStart });

  return (
    <StepSetup
      title="勇者大冒險設定"
      zhuyinStepKey="assist"
      zhuyinPosition="after"
      steps={steps}
      tabs
      {...start}
      cancel={cancel}
      note={note}
      share={playing ? undefined : {
        unit: "quiz-quest",
        bankId: saved?.id ?? null,
        setup: {
          bank: saved ? activeQuestions(saved) : null,
          title: saved?.title,
          cap,
          monsters,
          hearts,
        },
      }}
    />
  );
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
