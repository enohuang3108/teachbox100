"use client";

import { usePlacedCoins } from "@/components/coin/usePlacedCoins";
import type { SetupStep } from "@/components/organisms/StepSetup";
import { CoinTray, CoinWallet, Money } from "@/components/practice/Money";
import { PracticeCard, PracticeStage } from "@/components/practice/PracticeStage";
import { usePractice } from "@/components/practice/usePractice";
import { MaxAmountSetting } from "@/components/shop/MaxAmountSetting";
import { GamePageTemplate } from "@/components/templates/GamePageTemplate";
import { TRAY_LIMIT } from "@/lib/coin/boards";
import { availableCoinsFor } from "@/lib/coin/game";
import { createChangeTask, fewestCoins, payWith } from "@/lib/coin/questions";
import { useStoredState } from "@/lib/hooks/useStoredState";
import { SlidersHorizontal } from "lucide-react";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";

// three.js 只在瀏覽器跑，也不進頁面的主程式
const TillWorld = dynamic(() => import("@/components/coin/TillWorld"), {
  ssr: false,
});

const DRAWER = availableCoinsFor([1, 5, 10, 50, 100]);
const DRAWER_VALUES = DRAWER.map((coin) => coin.value);
type Task = ReturnType<typeof createChangeTask>;
/** 設定頁擺的那一題；上限調到比它低就照上限出 */
const DEMO: Task = { price: 37, paid: 50, change: 13, money: payWith(50) };

export default function CoinChangePage() {
  const practice = usePractice();
  const [maxAmount, setMaxAmount] = useStoredState("maxAmount", 300);
  const [{ price, paid, change, money }, setTask] = useState<Task>(DEMO);
  const placed = usePlacedCoins();
  const [flat, setFlat] = useState(false);
  const full = placed.coins.length >= TRAY_LIMIT;
  const { started } = practice;
  const { coins } = placed;
  const view = useMemo(() => {
    // 設定頁的木盤先擺好該找的錢，按開始才清空
    const example = started ? [] : fewestCoins(change, DRAWER_VALUES);
    return {
      price,
      money,
      coins: started
        ? coins
        : example.map((value, i) => ({
            id: -1 - i,
            value,
            name: `${value}元`,
          })),
      drawer: DRAWER_VALUES,
    };
  }, [price, money, change, coins, started]);

  const newQuestion = (preview = false) => {
    placed.clear();
    setTask(preview && maxAmount >= DEMO.price ? DEMO : createChangeTask(maxAmount));
  };

  // 答錯不清掉：錢留在找零盤上，看著差多少自己調
  const check = (animated: boolean) => {
    const off = placed.total - change;
    practice.judge(
      off === 0,
      off === 0
        ? {
            title: "找對了！",
            detail: `${paid} − ${price} = ${change} 元`,
            animated,
          }
        : {
            title: "再算一次",
            detail: `${off > 0 ? "多找了" : "少找了"} ${Math.abs(off)} 元`,
            animated,
          },
      () => off === 0 && newQuestion(),
    );
  };

  const steps: SetupStep[] = [
    {
      key: "question",
      label: "出題",
      icon: SlidersHorizontal,
      summary: `售價最高 ${maxAmount} 元`,
      content: <MaxAmountSetting title="賣多少錢的東西？" label="售價上限" value={maxAmount} onChange={setMaxAmount} />,
    },
  ];

  return (
    <GamePageTemplate
      page="coin-change"
      practice={practice}
      steps={steps}
      questionKey={`${maxAmount}`}
      onNewQuestion={newQuestion}
    >
      <PracticeStage
        practice={practice}
        world={(stage) => (
          <TillWorld
            {...stage}
            view={view}
            locked={practice.feedback !== null}
            onTakeCoin={placed.remove}
            onFail={() => {
              setFlat(true);
              stage.onFail();
            }}
          />
        )}
        card={
          <PracticeCard
            question="請挑出要找給客人的錢"
            hint="客人付的錢減掉售價，就是要找的錢。"
            onSkip={() => newQuestion()}
            submit={{
              label: "確定",
              disabled: placed.coins.length === 0,
              onSubmit: check,
            }}
          >
            {/* 提醒跟錢包排同一行，題目框不會變高、場景也就不會縮一下 */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 max-md:justify-center">
              <CoinWallet
                coins={DRAWER}
                onPick={(coin) => !full && placed.add(coin)}
                className="max-md:gap-x-[0.4em]"
              />
              {full && (
                <p role="status" className="text-ink-soft font-bold">
                  盤子放滿了，換成面額大的錢
                </p>
              )}
            </div>
          </PracticeCard>
        }
      >
        {/* 3D 木盤上每一枚錢都有自己的按鈕，這裡只留題目；畫不出 3D 才換成平面的盤子 */}
        <div className="grid size-full grid-cols-[1fr_1.4fr] items-center gap-4">
          <div className="text-ink flex flex-col items-center gap-4 text-[min(4.5cqw,6cqh)]">
            <p className="text-h2 font-bold tabular-nums">售價 {price} 元</p>
            <div role="group" aria-label={`客人付 ${paid} 元`} className="flex flex-wrap justify-center gap-[0.4em]">
              {money.map((value, i) => (
                <Money key={i} value={value} />
              ))}
            </div>
          </div>
          {flat && (
            <CoinTray
              coins={placed.coins}
              onRemove={placed.remove}
              label="找零盤"
              empty="從抽屜拿要找的錢，放到這裡"
              className="h-[min(100cqh,22rem)]"
            />
          )}
        </div>
      </PracticeStage>
    </GamePageTemplate>
  );
}
