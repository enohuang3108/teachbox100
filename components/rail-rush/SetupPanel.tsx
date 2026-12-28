"use client";

import { Library, SlidersHorizontal } from "lucide-react";
import { DialogDescription } from "@/components/atoms/shadcn/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/atoms/shadcn/radio-group";
import { useAssistStep } from "@/components/organisms/AssistStep";
import { QuestionBankStep } from "@/components/organisms/QuestionBankStep";
import { StepSetup } from "@/components/organisms/StepSetup";
import { DEFAULT_QUESTIONS } from "@/lib/questions/default-questions";
import { activeQuestions, useSelectedBank } from "@/lib/questions/library";
import { DIFFICULTIES, DIFFICULTY_CAP_LABEL, type Difficulty, type Question } from "@/lib/questions/types";
import { MAX_STAGES } from "@/lib/rail-rush/game";
import { useRailStore, type Mode } from "@/lib/rail-rush/store";
import { playableOf } from "@/lib/territory/rules";
import { SELECTED_OPTION } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";

/** 要當場判對錯：只出選擇與是非 */
const playableAll = (questions: Question[]) => playableOf(questions, "hard");

const MODES: { value: Mode; label: string; hint: string }[] = [
  { value: "solo", label: "單人", hint: "全班看大螢幕同一題" },
  { value: "team", label: "多人", hint: "學生用平板加入，各答各的" },
];

const LEVELS: { value: "easy" | "hard"; label: string; hint: string }[] = [
  { value: "easy", label: "簡單", hint: "鐵軌不限量" },
  { value: "hard", label: "困難", hint: "鋪鐵軌要木材，砍樹才有" },
];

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
  const { mode, level, stages, bankId, cap, ordered, setMode, setLevel, setStages, selectBank, setCap, setOrdered } = useRailStore();
  const assist = useAssistStep();
  const saved = useSelectedBank(bankId);
  const active = saved ? activeQuestions(saved) : DEFAULT_QUESTIONS;
  const playable = playableOf(active, cap);

  return (
    <StepSetup
      title="全線通車設定"
      zhuyinStepKey="assist"
      zhuyinPosition="after"
      blocker={
        playable.length > 0
          ? null
          : playableAll(active).length === 0
            ? "這份題庫沒有勾選可用的題目（只收選擇題與是非題）"
            : "這個難度上限抽不到題目，放寬一點"
      }
      tabs
      startLabel={startLabel}
      onStart={onStart}
      cancel={cancel}
      note={note}
      share={playing ? undefined : {
        unit: "rail-rush",
        setup: { mode, level, stages, bank: saved ? active : null, title: saved?.title, cap, ordered },
      }}
      steps={[
        {
          key: "bank",
          label: "題庫",
          icon: Library,
          summary: `${saved ? saved.title : "內建題庫"} ${playableAll(active).length} 題`,
          done: playable.length > 0,
          content: (
            <QuestionBankStep
              builtIn={DEFAULT_QUESTIONS}
              playable={playableAll}
              bankId={bankId}
              onSelect={selectBank}
              allowShort={false}
              templateName="全線通車題庫範本.xlsx"
              ordered={ordered}
              onOrderedChange={setOrdered}
            />
          ),
        },
        {
          key: "rules",
          label: "遊戲設定",
          icon: SlidersHorizontal,
          summary: `${stages} 關・${mode === "team" ? "多人" : LEVELS.find((l) => l.value === level)!.label}・題目${DIFFICULTY_CAP_LABEL[cap]}`,
          content: (
            <section className="space-y-8">
              <Choices
                title="單人或多人"
                hint={
                  mode === "team"
                    ? "大螢幕只看火車與大家的工具，題目在平板上。鋪一段鐵軌要 1 木材和 1 石頭，全班共用。"
                    : "點樹或石頭，全班一起答一題。"
                }
                value={mode}
                onChange={(value) => setMode(value as Mode)}
                options={MODES}
              />
              <Choices
                title="闖幾關"
                hint="每一關的地圖都不一樣，越後面樹和石頭越多。"
                value={String(stages)}
                onChange={(value) => setStages(Number(value))}
                options={Array.from({ length: MAX_STAGES }, (_, i) => ({ value: String(i + 1), label: `${i + 1} 關` }))}
              />
              {mode === "solo" && <Choices
                title="遊戲難度"
                hint="點樹或石頭要答對一題才拆得掉，放鐵軌不用答題。答題時火車照開。"
                value={level}
                onChange={(value) => setLevel(value as "easy" | "hard")}
                options={LEVELS}
              />}
              <Choices
                title="題目難度"
                hint="只從這個難度以下的題目抽。"
                value={cap}
                onChange={(value) => setCap(value as Difficulty)}
                options={DIFFICULTIES.map((d) => ({ value: d, label: DIFFICULTY_CAP_LABEL[d] }))}
              />
            </section>
          ),
        },
        assist,
      ]}
    />
  );
}

function Choices({
  title,
  hint,
  value,
  onChange,
  options,
}: {
  title: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string; hint?: string }[];
}) {
  return (
    <div className="space-y-4">
      <header>
        <h3 className="text-h3">{title}</h3>
        <DialogDescription>{hint}</DialogDescription>
      </header>
      <RadioGroup aria-label={title} value={value} onValueChange={onChange} className="flex flex-wrap gap-3">
        {options.map((option) => (
          <label key={option.value} className="group" htmlFor={`rail-${title}-${option.value}`}>
            <span
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 transition-colors duration-hover",
                SELECTED_OPTION,
              )}
            >
              <RadioGroupItem value={option.value} id={`rail-${title}-${option.value}`} />
              <span className="font-bold">{option.label}</span>
              {option.hint && <span className="text-caption text-muted-foreground">{option.hint}</span>}
            </span>
          </label>
        ))}
      </RadioGroup>
    </div>
  );
}
