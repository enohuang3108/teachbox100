"use client";

import Clock, { HAND_COLOR, type ClockTime } from "@/components/atoms/Clock";
import { Label } from "@/components/atoms/shadcn/label";
import { RadioGroup, RadioGroupItem } from "@/components/atoms/shadcn/radio-group";
import { Switch } from "@/components/atoms/shadcn/switch";
import { TickSlider } from "@/components/atoms/TickSlider";
import DigitAnswer, { type DigitConfig } from "@/components/molecules/answer/DigitAnswer";
import KeypadAnswer from "@/components/molecules/answer/KeypadAnswer";
import { AnswerMethod } from "@/components/molecules/setting/AnswerMethod";
import type { SetupStep } from "@/components/organisms/StepSetup";
import { AnswerButton } from "@/components/organisms/TeamQuestionCard";
import { PracticeCard, PracticeStage } from "@/components/practice/PracticeStage";
import { usePractice } from "@/components/practice/usePractice";
import { GamePageTemplate } from "@/components/templates/GamePageTemplate";
import {
  clockChoices,
  clockText,
  isClockAnswerCorrect,
  parseKeypadTime,
  randomClockTime,
  type ClockPeriod,
} from "@/lib/clock/game";
import type { ClockAnswerMethod } from "@/lib/clock/share";
import { useStoredState } from "@/lib/hooks/useStoredState";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { ANSWER_GRID, SELECTED_OPTION } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { useDebounce } from "@uidotdev/usehooks";
import { Clock3, MousePointerClick } from "lucide-react";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";

// three.js 只在瀏覽器跑，也不進頁面的主程式
const ClockWorld = dynamic(() => import("@/components/clock/ClockWorld"), { ssr: false });

const PERIODS: Record<ClockPeriod, string> = {
  am: "上午",
  pm: "下午",
  random: "隨機上下午",
};
const ANSWER_METHODS: Record<ClockAnswerMethod, string> = {
  digit: "數字調整",
  multiple: "選擇題",
  keypad: "鍵盤輸入",
};
/** 設定頁擺的時間：都在白天，標題後面不會是一片夜色 */
const DEMO: Record<ClockPeriod, ClockTime> = {
  am: { hour: 10, minute: 10, second: 0 },
  pm: { hour: 14, minute: 50, second: 0 },
  random: { hour: 8, minute: 20, second: 0 },
};
const NO_ANSWER: ClockTime = { hour: 0, minute: 0, second: 0 };

export default function CurrentTimePage() {
  const practice = usePractice();
  const [answer, setAnswer] = useState<ClockTime>(NO_ANSWER);
  // 正在拖滑桿調時間：針要直接跟著走
  const [dragging, setDragging] = useState(false);
  const [selected, setSelected] = useState<ClockTime>(NO_ANSWER);
  const [keypad, setKeypad] = useState("");
  // 舊版只有「隨機上下午（24 小時制）」開關存在 clockIs24Hour；還沒選過範圍的老師沿用它
  const [legacy24Hour] = useStoredState("clockIs24Hour", false);
  const [storedPeriod, setPeriod] = useStoredState<ClockPeriod | null>("clockPeriod", null);
  const period: ClockPeriod = storedPeriod ?? (legacy24Hour ? "random" : "am");
  // 只出上午或下午時，鐘面標好了上下午，孩子讀 1–12 點就算對
  const is24HourClock = period === "random";
  const [showMinuteHint, setShowMinuteHint] = useStoredState("clockShowMinuteHint", true);
  const [answerMethod, setAnswerMethod] = useStoredState<ClockAnswerMethod>("clockAnswerMethod", "multiple");
  useSharedSetup("clock-current-time", (setup) => {
    setPeriod(setup.period);
    setShowMinuteHint(setup.showMinuteHint);
    setAnswerMethod(setup.answerMethod);
    practice.setSetupOpen(true);
  });

  // 老師拖滑桿改題目時，鐘面即時跟著動；選項等停手 400ms 才換，拖動中不閃
  const settled = useDebounce(answer, 400);
  const choices = useMemo(
    () => clockChoices(settled, is24HourClock),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settled.hour, settled.minute, is24HourClock],
  );
  const submitted = answerMethod === "keypad" ? parseKeypadTime(keypad) : selected;

  const { hour, minute } = answer;
  const view = useMemo(() => ({ hour, minute, minutes: showMinuteHint, dragging }), [hour, minute, showMinuteHint, dragging]);

  const clearAnswer = () => {
    setSelected(NO_ANSWER);
    setKeypad("");
  };
  const newQuestion = (preview = false) => {
    setDragging(false);
    setAnswer(preview ? DEMO[period] : randomClockTime(period));
    clearAnswer();
  };

  // 答對換下一題；答錯不揭曉，清掉作答讓孩子再看一次同一個鐘面
  const check = (picked: ClockTime | null, animated: boolean) => {
    if (!picked || practice.feedback) return;
    const correct = isClockAnswerCorrect(answer, picked, is24HourClock);
    practice.judge(
      correct,
      correct
        ? { title: "答對了！", detail: `現在是 ${clockText(answer, true)}`, animated }
        : { title: "再看一次", detail: "短針看時、長針看分", animated },
      correct ? () => newQuestion() : clearAnswer,
    );
  };

  const digits: Record<string, DigitConfig> = {
    hour: { label: "時", max: is24HourClock ? 24 : 12, digits: 2, color: HAND_COLOR.hour },
    minute: { label: "分", max: 60, digits: 2, color: HAND_COLOR.minute },
  };

  const steps: SetupStep[] = [
    {
      key: "question",
      label: "題目",
      icon: Clock3,
      summary: `${PERIODS[period]}・${showMinuteHint ? "顯示" : "不顯示"}分鐘提示`,
      content: (
        <section className="space-y-5">
          <h3 className="text-h3 text-ink">出什麼時間？</h3>
          <RadioGroup
            aria-label="題目範圍"
            value={period}
            onValueChange={(v) => setPeriod(v as ClockPeriod)}
            className="space-y-2"
          >
            {Object.entries(PERIODS).map(([value, label]) => (
              <label key={value} className="group block" htmlFor={`period-${value}`}>
                <div
                  className={cn(
                    "flex w-full cursor-pointer items-center space-x-2 rounded-full border p-2 transition-colors",
                    SELECTED_OPTION,
                  )}
                >
                  <RadioGroupItem value={value} id={`period-${value}`} />
                  <span className="text-sm font-medium">{label}</span>
                </div>
              </label>
            ))}
          </RadioGroup>
          <div className="flex items-center space-x-2">
            <Switch id="minute-hint" checked={showMinuteHint} onCheckedChange={setShowMinuteHint} />
            <Label htmlFor="minute-hint">顯示分鐘提示（鐘面外圈的 0、5、10…）</Label>
          </div>
        </section>
      ),
    },
    {
      key: "answer",
      label: "回答",
      icon: MousePointerClick,
      summary: ANSWER_METHODS[answerMethod] ?? "",
      content: (
        <section className="space-y-5">
          <header>
            <h3 className="text-h3 text-ink">學生怎麼回答？</h3>
            <p className="text-muted-foreground mt-1 text-sm">選擇題最快，適合剛學看時鐘的孩子。</p>
          </header>
          <AnswerMethod answerMethod={answerMethod} setAnswerMethod={(m) => setAnswerMethod(m as ClockAnswerMethod)} />
        </section>
      ),
    },
  ];

  return (
    <GamePageTemplate
      page="clock-current-time"
      practice={practice}
      steps={steps}
      questionKey={period}
      onNewQuestion={newQuestion}
      share={{ unit: "clock-current-time", setup: { period, showMinuteHint, answerMethod } }}
    >
      <PracticeStage
        practice={practice}
        world={(stage) => <ClockWorld {...stage} view={view} />}
        tools={
          <div className="border-border bg-card flex h-full max-h-120 min-h-0 flex-col items-center gap-2 rounded-full border px-1.5 pt-4 pb-3 shadow-xs">
            <TickSlider
              value={answer.hour * 60 + answer.minute}
              onChange={(total) => {
                setDragging(true);
                setAnswer((prev) => ({ ...prev, hour: Math.floor(total / 60), minute: total % 60 }));
              }}
              min={0}
              max={1439}
              step={1}
              tickEvery={60}
              majorEvery={360}
              orientation="vertical"
              label="調整時間"
              className="min-h-0 flex-1"
            />
            <span aria-hidden className="text-ink-soft text-center text-xs leading-tight font-bold">調<br />時間</span>
          </div>
        }
        card={
          <PracticeCard
            question="請問現在的時間是？"
            hint="短針看時，選比較小的數字；長針看分，5 個一數。"
            onSkip={() => newQuestion()}
            submit={
              answerMethod === "multiple"
                ? undefined
                : { label: "確定", disabled: !submitted, onSubmit: (pointer) => check(submitted, pointer) }
            }
          >
            {answerMethod === "keypad" ? (
              <KeypadAnswer
                value={keypad}
                onChange={(v) => setKeypad(v.slice(0, 4))}
                placeholder="9 點 30 分就按 9 3 0"
                display={(v) => (v.length < 3 ? v : `${v.slice(0, -2)}:${v.slice(-2)}`)}
              />
            ) : answerMethod === "multiple" ? (
              <div className={cn(ANSWER_GRID, "grid-cols-2 gap-[0.8cqw]")}>
                {choices.map((choice, i) => (
                  <AnswerButton
                    key={`${choice.hour}:${choice.minute}`}
                    side="blue"
                    letter={"ABCD"[i]}
                    label={clockText(choice, is24HourClock)}
                    option={clockText(choice, is24HourClock)}
                    disabled={false}
                    state="idle"
                    onAnswer={(pointer) => check(choice, pointer)}
                  />
                ))}
              </div>
            ) : (
              <DigitAnswer
                value={{ hour: selected.hour, minute: selected.minute }}
                onChange={({ hour, minute }) => setSelected((prev) => ({ ...prev, hour, minute }))}
                config={digits}
              />
            )}
          </PracticeCard>
        }
      >
        <div className="grid size-full place-items-center">
          <Clock
            time={answer}
            showAmPm
            showMinuteNumbers={showMinuteHint}
            dragging={dragging}
            className="w-[min(100cqw,92cqh)] max-md:w-[min(100%,19rem)]"
          />
        </div>
      </PracticeStage>
    </GamePageTemplate>
  );
}
