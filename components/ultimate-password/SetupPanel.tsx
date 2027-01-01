"use client";

import { DialogDescription } from "@/components/atoms/shadcn/dialog";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/atoms/shadcn/radio-group";
import { useAssistStep } from "@/components/organisms/AssistStep";
import { QuestionBankStep } from "@/components/organisms/QuestionBankStep";
import { StepSetup, type SetupStep } from "@/components/organisms/StepSetup";
import { useFreshBank } from "@/components/organisms/useFreshBank";
import { useFirstBank } from "@/lib/questions/first-bank";
import { activeQuestions, useSelectedBank } from "@/lib/questions/library";
import {
  GRID_SIZES,
  TIME_LIMITS,
  type TimeLimit,
} from "@/lib/ultimate-password/game";
import { ULTIMATE_PASSWORD_QUESTIONS } from "@/lib/ultimate-password/questions";
import { useUltimatePasswordStore } from "@/lib/ultimate-password/store";
import {
  DIFFICULTIES,
  DIFFICULTY_CAP_LABEL,
  type Difficulty,
  type Question,
} from "@/lib/questions/types";
import { playableOf } from "@/lib/territory/rules";
import { SELECTED_OPTION } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { Library, SlidersHorizontal } from "lucide-react";

/** 答對題目才能猜密碼：只出選擇、是非與填空 */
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
    bankId,
    cap,
    ordered,
    selectBank,
    setCap,
    setOrdered,
    low,
    high,
    setRange,
    minutes,
    setMinutes,
  } = useUltimatePasswordStore();
  const assist = useAssistStep();
  const saved = useSelectedBank(bankId);
  const active = saved ? activeQuestions(saved) : ULTIMATE_PASSWORD_QUESTIONS;
  const playable = playableOf(active, cap);

  const blocker =
    playable.length === 0
      ? playableAll(active).length === 0
        ? "這份題庫沒有勾選可用的題目（只收選擇、是非與填空題）"
        : "這個難度上限抽不到題目，放寬一點"
      : null;

  const steps: SetupStep[] = [
    {
      key: "bank",
      label: "題庫",
      icon: Library,
      summary: `${saved ? saved.title : "示範題庫"} ${playableAll(active).length} 題`,
      done: playable.length > 0,
      content: (
        <QuestionBankStep
          builtIn={ULTIMATE_PASSWORD_QUESTIONS}
          playable={playableAll}
          bankId={bankId}
          onSelect={selectBank}
          allowShort={false}
          templateName="終極密碼題庫範本.xlsx"
          ordered={ordered}
          onOrderedChange={setOrdered}
        />
      ),
    },
    {
      key: "cap",
      label: "遊戲設定",
      icon: SlidersHorizontal,
      summary: `${DIFFICULTY_CAP_LABEL[cap]}・${low}–${high}・${minutes ? `限時 ${minutes} 分鐘` : "不限時"}`,
      done: true,
      content: (
        <section className="space-y-8">
          <div className="space-y-5">
            <header>
              <h3 className="text-h3 text-ink">題目要多難？</h3>
              <DialogDescription className="mt-1">
                只從這個難度以下的題目抽。全班看同一題，挑大多數人答得出來的就好。
              </DialogDescription>
            </header>
            <RadioGroup
              value={cap}
              onValueChange={(v) => setCap(v as Difficulty)}
              className="flex flex-wrap gap-2"
            >
              {DIFFICULTIES.map((d) => (
                <label key={d} className="group" htmlFor={`password-cap-${d}`}>
                  <span
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 transition-colors duration-hover",
                      SELECTED_OPTION,
                    )}
                  >
                    <RadioGroupItem value={d} id={`password-cap-${d}`} />
                    <span className="text-sm font-medium">
                      {DIFFICULTY_CAP_LABEL[d]}
                    </span>
                  </span>
                </label>
              ))}
            </RadioGroup>
          </div>

          <div className="space-y-3">
            <header>
              <h3 className="text-h3 text-ink">密碼藏在哪個範圍？</h3>
              <DialogDescription className="mt-1">
                石台上每個數字一個洞，排成正方形。
              </DialogDescription>
            </header>
            <RadioGroup
              value={String(high)}
              onValueChange={(v) => setRange(1, Number(v))}
              className="flex flex-wrap gap-2"
            >
              {GRID_SIZES.map((n) => (
                <label key={n} className="group" htmlFor={`password-size-${n}`}>
                  <span
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 transition-colors duration-hover",
                      SELECTED_OPTION,
                    )}
                  >
                    <RadioGroupItem value={String(n)} id={`password-size-${n}`} />
                    <span className="text-sm font-medium tabular-nums">
                      1 到 {n}
                      <span className="text-ink-soft ml-1.5">
                        {Math.sqrt(n)}×{Math.sqrt(n)}
                      </span>
                    </span>
                  </span>
                </label>
              ))}
            </RadioGroup>
          </div>

          <div className="space-y-3">
            <header>
              <h3 className="text-h3 text-ink">要不要限時？</h3>
              <DialogDescription className="mt-1">
                從開始遊戲算起，時間到還沒破解，密碼就爆炸、這局結束。
              </DialogDescription>
            </header>
            <RadioGroup
              value={String(minutes)}
              onValueChange={(v) => setMinutes(Number(v) as TimeLimit)}
              className="flex flex-wrap gap-2"
            >
              {TIME_LIMITS.map((m) => (
                <label key={m} className="group" htmlFor={`password-time-${m}`}>
                  <span
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 transition-colors duration-hover",
                      SELECTED_OPTION,
                    )}
                  >
                    <RadioGroupItem
                      value={String(m)}
                      id={`password-time-${m}`}
                    />
                    <span className="text-sm font-medium">
                      {m ? `${m} 分鐘` : "不限時"}
                    </span>
                  </span>
                </label>
              ))}
            </RadioGroup>
          </div>
        </section>
      ),
    },
    assist,
  ];

  useFirstBank({ game: "ultimate-password", bankId, playing, playable: playableAll, onSelect: selectBank });
  const start = useFreshBank({ bankId, resuming: playing && !cancel, blocker, startLabel, onStart });

  return (
    <StepSetup
      title="終極密碼設定"
      zhuyinStepKey="assist"
      zhuyinPosition="after"
      steps={steps}
      tabs
      {...start}
      cancel={cancel}
      note={note}
      share={playing ? undefined : {
        unit: "ultimate-password",
        bankId: saved?.id ?? null,
        setup: {
          bank: saved ? activeQuestions(saved) : null,
          title: saved?.title,
          cap,
          low,
          high,
          minutes,
          ordered,
        },
      }}
    />
  );
}
