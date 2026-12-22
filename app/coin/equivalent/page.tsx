"use client";

import { usePlacedCoins } from "@/components/coin/usePlacedCoins";
import { AvailableCoins } from "@/components/molecules/setting/AvailableCoins";
import type { SetupStep } from "@/components/organisms/StepSetup";
import { CoinTray, CoinWallet, Money } from "@/components/practice/Money";
import { PracticeCard, PracticeStage } from "@/components/practice/PracticeStage";
import { usePractice } from "@/components/practice/usePractice";
import { GamePageTemplate } from "@/components/templates/GamePageTemplate";
import { PAN_LIMIT } from "@/lib/coin/boards";
import { availableCoinsFor } from "@/lib/coin/game";
import { exchangeTargets, fewestCoins, pickExchangeTarget } from "@/lib/coin/questions";
import { useStoredState } from "@/lib/hooks/useStoredState";
import type { Coin } from "@/lib/types/types";
import { Coins } from "lucide-react";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";

// three.js 只在瀏覽器跑，也不進頁面的主程式
const BalanceWorld = dynamic(() => import("@/components/coin/BalanceWorld"), {
  ssr: false,
});

export default function CoinEquivalentPage() {
  const practice = usePractice();
  const [enabledCoins, setEnabledCoins] = useStoredState("coinEquivalentEnabledCoins", [1, 5, 10, 50]);
  const wallet = useMemo(() => availableCoinsFor(enabledCoins), [enabledCoins]);
  const [target, setTarget] = useState<Coin>(wallet[0]);
  const placed = usePlacedCoins();
  const [flat, setFlat] = useState(false);
  const full = placed.coins.length >= PAN_LIMIT;
  const { started } = practice;
  const { coins } = placed;
  const view = useMemo(() => {
    const values = wallet.map((coin) => coin.value);
    // 設定頁的天平擺好一組一樣多的錢，按開始才清空
    const example = started
      ? []
      : fewestCoins(
          target.value,
          values.filter((value) => value < target.value),
          PAN_LIMIT,
        );
    return {
      target: target.value,
      coins: started
        ? coins
        : example.map((value, i) => ({
            id: -1 - i,
            value,
            name: `${value}元`,
          })),
      wallet: values,
    };
  }, [wallet, target, coins, started]);

  const newQuestion = (preview = false) => {
    placed.clear();
    // 設定頁擺最小的一題，一眼看得懂在換什麼
    setTarget((prev) => (preview ? exchangeTargets(wallet)[0] : pickExchangeTarget(wallet, prev)));
  };

  // 答錯不清掉：錢留在盤上，看著差多少自己調
  const check = (animated: boolean) => {
    const off = placed.total - target.value;
    practice.judge(
      off === 0,
      off === 0
        ? { title: "一樣多！", detail: `剛好是 ${target.value} 元`, animated }
        : {
            title: "還不一樣多",
            detail: `${off > 0 ? "多了" : "少了"} ${Math.abs(off)} 元`,
            animated,
          },
      () => off === 0 && newQuestion(),
    );
  };

  const steps: SetupStep[] = [
    {
      key: "question",
      label: "出題",
      icon: Coins,
      summary: `${wallet.length} 種錢`,
      content: (
        <section className="space-y-5">
          <header>
            <h3 className="text-h3 text-ink">用哪些錢來換？</h3>
            <p className="text-muted-foreground mt-1 text-sm">題目和錢包都只會出現選到的錢。</p>
          </header>
          <AvailableCoins enabledCoins={enabledCoins} setEnabledCoins={setEnabledCoins} />
        </section>
      ),
    },
  ];

  return (
    <GamePageTemplate
      page="coin-equivalent"
      practice={practice}
      steps={steps}
      questionKey={wallet.map((coin) => coin.value).join()}
      onNewQuestion={newQuestion}
    >
      <PracticeStage
        practice={practice}
        world={(stage) => (
          <BalanceWorld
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
            question="請挑選相同價值的硬幣或鈔票"
            hint="兩邊一樣重，就是一樣多錢。"
            onSkip={() => newQuestion()}
            submit={{
              label: "確定",
              disabled: placed.coins.length === 0,
              onSubmit: check,
            }}
          >
            {/* 提醒跟錢包排同一行，題目框不會變高、場景也就不會縮一下 */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 max-md:justify-center">
              <CoinWallet coins={wallet} onPick={(coin) => !full && placed.add(coin)} />
              {full && (
                <p role="status" className="text-ink-soft font-bold">
                  盤子放滿了，換成面額大的錢
                </p>
              )}
            </div>
          </PracticeCard>
        }
      >
        {/* 3D 天平上每一枚錢都有自己的按鈕，這裡只留題目；畫不出 3D 才換成平面的盤子 */}
        <div className="grid size-full grid-cols-[1fr_1.4fr] items-center gap-4">
          <div className="grid place-items-center text-[min(5cqw,8cqh)]">
            <Money value={target.value} />
          </div>
          {flat && (
            <CoinTray
              coins={placed.coins}
              onRemove={placed.remove}
              label="換出來的錢"
              empty="點錢包裡的錢，放到這裡"
              className="h-[min(100cqh,22rem)]"
            />
          )}
        </div>
      </PracticeStage>
    </GamePageTemplate>
  );
}
