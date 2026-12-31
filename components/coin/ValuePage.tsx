"use client";

import DigitAnswer, { type DigitConfig } from "@/components/molecules/answer/DigitAnswer";
import KeypadAnswer from "@/components/molecules/answer/KeypadAnswer";
import { AnswerMethod } from "@/components/molecules/setting/AnswerMethod";
import { AvailableCoins } from "@/components/molecules/setting/AvailableCoins";
import { CoinsOrder } from "@/components/molecules/setting/CoinsOrder";
import { MoneyRange, useMoneyRange } from "@/components/molecules/setting/MoneyRange";
import type { SetupStep } from "@/components/organisms/StepSetup";
import { AnswerButton } from "@/components/organisms/TeamQuestionCard";
import { Money } from "@/components/practice/Money";
import { PracticeCard, PracticeStage } from "@/components/practice/PracticeStage";
import { usePractice } from "@/components/practice/usePractice";
import { GamePageTemplate } from "@/components/templates/GamePageTemplate";
import { generateChoices, generateRandomCoins, sumValues } from "@/lib/coin/game";
import { useStoredState } from "@/lib/hooks/useStoredState";
import type { Coin } from "@/lib/types/types";
import { ANSWER_GRID } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { Coins, MousePointerClick } from "lucide-react";
import { useMemo, useState } from "react";
import { VALUE_COINS, VALUE_MAX, valueDemo } from "./opening";
import { PicnicWorld } from "./PicnicWorld";
import type { Engine } from "@/components/practice/Spots";

const METHODS: Record<string, string> = { digit: "數字調整", multiple: "選擇題", keypad: "鍵盤輸入" };
const DIGITS: Record<string, DigitConfig> = {
  thousand: { label: "千", max: 10, digits: 1 },
  hundred: { label: "百", max: 10, digits: 1 },
  ten: { label: "十", max: 10, digits: 1 },
  one: { label: "個", max: 10, digits: 1 },
};
const NONE = { thousand: 0, hundred: 0, ten: 0, one: 0 };

export function ValuePage({ Engine }: { Engine: Engine }) {
  const practice = usePractice();
  const [answerMethod, setAnswerMethod] = useStoredState("coinValueAnswerMethod", "digit");
  const [enabledCoins, setEnabledCoins] = useStoredState("coinValueEnabledCoins", VALUE_COINS);
  const [isOrdered, setIsOrdered] = useStoredState("coinValueOrdered", true);
  const { minAmount, maxAmount, setMoneyRange } = useMoneyRange();

  const [coins, setCoins] = useState<Coin[]>(() => valueDemo(VALUE_COINS, VALUE_MAX));
  const [choices, setChoices] = useState<number[]>([]);
  const [digits, setDigits] = useState<Record<string, number>>(NONE);
  const [keypad, setKeypad] = useState("");
  const total = sumValues(coins);
  const values = useMemo(() => coins.map((coin) => coin.value), [coins]);
  const submitted =
    answerMethod === "keypad"
      ? Number(keypad)
      : digits.thousand * 1000 + digits.hundred * 100 + digits.ten * 10 + digits.one;
  // 選到的錢都比上限大，一枚都放不進去
  const impossible = Math.min(...enabledCoins) > maxAmount;

  const clearAnswer = () => {
    setDigits(NONE);
    setKeypad("");
  };
  const newQuestion = (preview = false) => {
    clearAnswer();
    const demo = preview ? valueDemo(enabledCoins, maxAmount) : [];
    // 示範的錢沒變就留著：換新的陣列，場景會重倒一次
    if (demo.length > 0 && demo.map(({ value }) => value).join() === values.join()) return;
    const next = demo.length > 0 ? demo : generateRandomCoins(enabledCoins, isOrdered, minAmount, maxAmount);
    setCoins(next);
    setChoices(generateChoices(sumValues(next)));
  };

  // 答錯不揭曉，清掉作答再數一次同一堆錢
  const check = (picked: number, animated: boolean) => {
    if (practice.feedback) return;
    const correct = picked === total;
    practice.judge(
      correct,
      correct
        ? { title: "答對了！", detail: `總共 ${total} 元`, animated }
        : { title: "再數一次", detail: "從最大的錢開始加", animated },
      correct ? () => newQuestion() : clearAnswer,
    );
  };

  const steps: SetupStep[] = [
    {
      key: "question",
      label: "出題",
      icon: Coins,
      summary: `${minAmount}～${maxAmount} 元`,
      content: (
        <section className="space-y-6">
          <h3 className="text-h3 text-ink">數哪些錢？</h3>
          <AvailableCoins enabledCoins={enabledCoins} setEnabledCoins={setEnabledCoins} />
          <MoneyRange minAmount={minAmount} maxAmount={maxAmount} onChange={setMoneyRange} />
          {impossible && (
            <p role="alert" className="text-danger-ink text-sm font-medium">
              選到的錢都超過 {maxAmount} 元，請多選小一點的錢，或把總金額調高。
            </p>
          )}
          <CoinsOrder isOrdered={isOrdered} setIsOrdered={setIsOrdered} />
        </section>
      ),
    },
    {
      key: "answer",
      label: "回答",
      icon: MousePointerClick,
      summary: METHODS[answerMethod] ?? "",
      content: (
        <section className="space-y-5">
          <header>
            <h3 className="text-h3 text-ink">學生怎麼回答？</h3>
            <p className="text-muted-foreground mt-1 text-sm">選擇題最快，適合剛學加法的孩子。</p>
          </header>
          <AnswerMethod answerMethod={answerMethod} setAnswerMethod={setAnswerMethod} />
        </section>
      ),
    },
  ];

  return (
    <GamePageTemplate
      page="coin-value"
      practice={practice}
      steps={steps}
      questionKey={[enabledCoins, isOrdered, minAmount, maxAmount].join()}
      onNewQuestion={newQuestion}
    >
      <PracticeStage
        practice={practice}
        world={(stage) => <PicnicWorld Engine={Engine} {...stage} coins={values} wallet={enabledCoins} />}
        card={
          <PracticeCard
            question={impossible ? "選到的錢都太大，請到設定調整。" : "這些錢總共是多少元？"}
            hint="從最大的錢開始加，一樣的錢放在一起算。"
            onSkip={() => newQuestion()}
            submit={
              answerMethod === "multiple"
                ? undefined
                : {
                    label: "確定",
                    disabled: impossible || submitted === 0,
                    onSubmit: (pointer) => check(submitted, pointer),
                  }
            }
          >
            {answerMethod === "multiple" ? (
              <div className={cn(ANSWER_GRID, "grid-cols-2 gap-[0.8cqw]")}>
                {choices.map((choice, i) => (
                  <AnswerButton
                    key={choice}
                    side="blue"
                    letter={"ABCD"[i]}
                    label={`${choice} 元`}
                    option={`${choice} 元`}
                    disabled={impossible}
                    state="idle"
                    onAnswer={(pointer) => check(choice, pointer)}
                  />
                ))}
              </div>
            ) : answerMethod === "keypad" ? (
              <KeypadAnswer value={keypad} onChange={(v) => setKeypad(v.replace(/^0+/, "").slice(0, 4))} />
            ) : (
              <DigitAnswer
                value={digits}
                onChange={(next) => setDigits({ ...NONE, ...next })}
                config={DIGITS}
                // 手機四位數排得進一行：單位移到數字上面
                className="max-md:gap-2 max-md:[&>div]:flex-col-reverse"
              />
            )}
          </PracticeCard>
        }
      >
        <div className="flex size-full flex-wrap content-center items-center justify-center gap-[0.6em] text-[min(4.4cqw,4.6cqh)] md:text-[min(3.4cqw,4.6cqh)]">
          {coins.map((coin, i) => (
            <Money key={i} value={coin.value} />
          ))}
        </div>
      </PracticeStage>
    </GamePageTemplate>
  );
}
