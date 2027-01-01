"use client";

import { Library, SlidersHorizontal } from "lucide-react";
import { DialogDescription } from "@/components/atoms/shadcn/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/atoms/shadcn/radio-group";
import { useAssistStep } from "@/components/organisms/AssistStep";
import { QuestionBankStep } from "@/components/organisms/QuestionBankStep";
import { StepSetup } from "@/components/organisms/StepSetup";
import { useFreshBank } from "@/components/organisms/useFreshBank";
import { useFirstBank } from "@/lib/questions/first-bank";
import { DEFAULT_QUESTIONS } from "@/lib/questions/default-questions";
import { activeQuestions, useSelectedBank } from "@/lib/questions/library";
import { DIFFICULTIES, DIFFICULTY_CAP_LABEL, type Difficulty, type Question } from "@/lib/questions/types";
import { STAGE_OPTIONS, type Mode, type Speed } from "@/lib/rail-rush/game";
import { useRailStore } from "@/lib/rail-rush/store";
import { playableOf } from "@/lib/territory/rules";
import { SELECTED_OPTION } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";

/** 要當場判對錯：只出選擇、是非與填空 */
const playableAll = (questions: Question[]) => playableOf(questions, "hard");

const MODES: { value: Mode; label: string; hint: string }[] = [
  { value: "solo", label: "單人", hint: "全班看大螢幕同一題" },
  { value: "team", label: "多人", hint: "學生用平板加入，各答各的" },
];

const SPEED_OPTIONS: { value: Speed; label: string; hint?: string }[] = [
  { value: "easy", label: "簡單", hint: "慢，有時間討論" },
  { value: "normal", label: "普通" },
  { value: "hard", label: "困難", hint: "快，要快速回答" },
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
  const { mode, speed, stages, bankId, cap, ordered, setMode, setSpeed, setStages, selectBank, setCap, setOrdered } = useRailStore();
  const assist = useAssistStep();
  const saved = useSelectedBank(bankId);
  const active = saved ? activeQuestions(saved) : DEFAULT_QUESTIONS;
  const playable = playableOf(active, cap);

  const blocker =
    playable.length > 0
      ? null
      : playableAll(active).length === 0
        ? "這份題庫沒有勾選可用的題目（只收選擇、是非與填空題）"
        : "這個難度上限抽不到題目，放寬一點";
  useFirstBank({ game: "rail-rush", bankId, playing, playable: playableAll, onSelect: selectBank });
  const start = useFreshBank({ bankId, resuming: playing && !cancel, startsLater: mode === "team", blocker, startLabel, onStart });

  return (
    <StepSetup
      title="全線通車設定"
      zhuyinStepKey="assist"
      zhuyinPosition="after"
      tabs
      {...start}
      cancel={cancel}
      note={note}
      share={playing ? undefined : {
        unit: "rail-rush",
        bankId: saved?.id ?? null,
        setup: { mode, speed, stages, bank: saved ? active : null, title: saved?.title, cap, ordered },
      }}
      steps={[
        {
          key: "bank",
          label: "題庫",
          icon: Library,
          summary: `${saved ? saved.title : "示範題庫"} ${playableAll(active).length} 題`,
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
          summary: `${stages} 關・${mode === "team" ? "多人・" : ""}火車${SPEED_OPTIONS.find((s) => s.value === speed)!.label}・題目${DIFFICULTY_CAP_LABEL[cap]}`,
          content: (
            <section className="space-y-8">
              <Choices
                title="單人或多人"
                hint={
                  mode === "team"
                    ? "大螢幕只看火車與大家的工具，題目在平板上。木頭和石頭全班共用。"
                    : "點樹或石頭，全班一起答一題。"
                }
                value={mode}
                onChange={(value) => setMode(value as Mode)}
                options={MODES}
              />
              <Choices title="火車速度" value={speed} onChange={(value) => setSpeed(value as Speed)} options={SPEED_OPTIONS} />
              <Choices
                title="闖幾關"
                value={String(stages)}
                onChange={(value) => setStages(Number(value))}
                options={STAGE_OPTIONS.map((n) => ({ value: String(n), label: `${n} 關` }))}
              />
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
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string; hint?: string }[];
}) {
  return (
    <div className="space-y-4">
      <header>
        <h3 className="text-h3">{title}</h3>
        {hint && <DialogDescription>{hint}</DialogDescription>}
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
