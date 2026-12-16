"use client";

import { DialogDescription } from "@/components/atoms/shadcn/dialog";
import { Input } from "@/components/atoms/shadcn/input";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/atoms/shadcn/radio-group";
import { QuestionBankStep } from "@/components/organisms/QuestionBankStep";
import { StepSetup, type SetupStep } from "@/components/organisms/StepSetup";
import { HEART_OPTIONS, MONSTER_OPTIONS, minQuestions, playableOf, type Mode } from "@/lib/quest/game";
import { DEFAULT_NAMES, useQuestStore } from "@/lib/quest/store";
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
import { useZhuyinPreferences } from "@/lib/zhuyin";
import { Accessibility, Library, SlidersHorizontal } from "lucide-react";

/** 要當場判對錯：只出選擇與是非 */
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
    bankId, cap, mode, monsters, hearts, names,
    selectBank, setCap, setMode, setMonsters, setHearts, setName,
  } = useQuestStore();
  const zhuyin = useZhuyinPreferences((state) => state.units["/quiz/quest"] ?? false);
  const saved = useSelectedBank(bankId);
  const active = saved ? activeQuestions(saved) : DEFAULT_QUESTIONS;
  const playable = playableOf(active, cap);
  // 比賽每隊各拿一整份、合作兩隊分一份，所以都看整份夠不夠
  const needed = minQuestions({ monsters, hearts });

  const blocker =
    playable.length < needed
      ? playableAll(active).length < needed
        ? `這份題庫只有 ${playableAll(active).length} 題選擇或是非題，${monsters} 隻怪物、${hearts} 顆心至少要 ${needed} 題`
        : `這個難度上限只有 ${playable.length} 題，${monsters} 隻怪物、${hearts} 顆心至少要 ${needed} 題`
      : !names[0].trim() || !names[1].trim()
        ? "兩隊都要有名字"
        : null;

  const steps: SetupStep[] = [
    {
      key: "bank",
      label: "題庫",
      icon: Library,
      summary: `${saved ? saved.title : "內建題庫"} ${playableAll(active).length} 題`,
      done: playable.length >= needed,
      content: (
        <QuestionBankStep
          builtIn={DEFAULT_QUESTIONS}
          playable={playableAll}
          bankId={bankId}
          onSelect={selectBank}
          allowShort={false}
          templateName="打怪闖關題庫範本.xlsx"
        />
      ),
    },
    {
      key: "rules",
      label: "遊戲設定",
      icon: SlidersHorizontal,
      summary: `${mode === "coop" ? "合作" : "比賽"}・${monsters} 隻・${hearts} 顆心`,
      content: (
        <section className="space-y-6">
          <header>
            <h3 className="text-h3 text-ink">怎麼打怪？</h3>
            <DialogDescription className="mt-1">
              答對扣怪物一滴血，答錯怪物反擊、扣一顆心並等三秒。怪物越後面越硬，最多三滴血。
            </DialogDescription>
          </header>

          <Field
            label="模式"
            value={mode}
            onChange={(value) => setMode(value as Mode)}
            options={[
              { value: "versus", label: "比賽：各打各的，先打完的贏" },
              { value: "coop", label: "合作：兩隊一起打同一排" },
            ]}
          />
          <Field
            label="怪物數"
            value={String(monsters)}
            onChange={(value) => setMonsters(Number(value))}
            options={MONSTER_OPTIONS.map((n) => ({ value: String(n), label: `${n} 隻` }))}
          />
          <Field
            label={mode === "coop" ? "心數（兩隊共用）" : "心數（每隊）"}
            value={String(hearts)}
            onChange={(value) => setHearts(Number(value))}
            options={HEART_OPTIONS.map((n) => ({ value: String(n), label: `${n} 顆` }))}
          />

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

  return (
    <StepSetup
      title="打怪闖關設定"
      zhuyinStepKey="assist"
      zhuyinPosition="after"
      steps={steps}
      blocker={blocker}
      tabs
      startLabel={startLabel}
      onStart={onStart}
      cancel={cancel}
      note={note}
      share={playing ? undefined : {
        unit: "quiz-quest",
        setup: {
          bank: saved ? activeQuestions(saved) : null,
          title: saved?.title,
          cap,
          mode,
          monsters,
          hearts,
          names,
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
