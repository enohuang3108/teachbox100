"use client";

import { usePlacedCoins } from "@/components/coin/usePlacedCoins";
import type { SetupStep } from "@/components/organisms/StepSetup";
import { CoinWallet } from "@/components/practice/Money";
import { PracticeCard, PracticeStage } from "@/components/practice/PracticeStage";
import { usePractice } from "@/components/practice/usePractice";
import { FlatPay } from "@/components/shop/Flat";
import { MaxAmountSetting } from "@/components/shop/MaxAmountSetting";
import { MAX_COINS, payQuestion } from "@/components/shop/questions";
import { GamePageTemplate } from "@/components/templates/GamePageTemplate";
import { AVAILABLE_COINS } from "@/lib/constants/game";
import { useStoredState } from "@/lib/hooks/useStoredState";
import { SlidersHorizontal } from "lucide-react";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";

// three.js 只在瀏覽器跑，也不進頁面的主程式
const PayWorld = dynamic(() => import("@/components/shop/PayWorld"), { ssr: false });

export default function CoinPayPage() {
  const practice = usePractice();
  const [maxAmount, setMaxAmount] = useStoredState("maxAmount", 300);
  const [question, setQuestion] = useState(() => payQuestion(300, { preview: true }));
  const { product, price } = question;
  const { coins, total, add, remove, clear } = usePlacedCoins();
  const [flat, setFlat] = useState(false);
  const full = coins.length >= MAX_COINS;
  const wallet = useMemo(() => AVAILABLE_COINS.filter(({ value }) => value <= maxAmount), [maxAmount]);
  const view = useMemo(
    () => ({ id: product.id, price, coins, wallet: wallet.map(({ value }) => value) }),
    [product.id, price, coins, wallet],
  );

  const newQuestion = (preview = false) => {
    setQuestion(payQuestion(maxAmount, { preview, previous: product.id }));
    clear();
  };

  // 付錯不揭曉、錢也留在盤上：看著差幾元自己調
  const check = (animated: boolean) => {
    const off = total - price;
    practice.judge(
      off === 0,
      off === 0
        ? { title: "付款成功！", detail: `${product.name} ${price} 元`, animated }
        : { title: off > 0 ? "付太多了" : "錢不夠", detail: `${off > 0 ? "多了" : "還少"} ${Math.abs(off)} 元`, animated },
      () => off === 0 && newQuestion(),
    );
  };

  const steps: SetupStep[] = [
    {
      key: "question",
      label: "出題",
      icon: SlidersHorizontal,
      summary: `最高 ${maxAmount} 元`,
      content: <MaxAmountSetting title="賣多少錢的東西？" label="金額上限" value={maxAmount} onChange={setMaxAmount} />,
    },
  ];

  return (
    <GamePageTemplate
      page="coin-pay"
      practice={practice}
      steps={steps}
      questionKey={`${maxAmount}`}
      onNewQuestion={newQuestion}
    >
      <PracticeStage
        practice={practice}
        world={(stage) => (
          <PayWorld
            {...stage}
            view={view}
            locked={practice.feedback !== null}
            onTakeCoin={remove}
            onFail={() => {
              setFlat(true);
              stage.onFail();
            }}
          />
        )}
        card={
          <PracticeCard
            question="請挑出剛好的錢來付款"
            hint="先拿面額大的，不夠再用小的補。"
            className="max-w-[max(64rem,72cqw)]"
            onSkip={() => newQuestion()}
            submit={{ label: "付款", disabled: coins.length === 0, onSubmit: check }}
          >
            <CoinWallet
              coins={wallet}
              onPick={(coin) => !full && add(coin)}
              className={maxAmount >= 500 ? "gap-x-[0.5em] md:text-[clamp(0.8rem,1.08cqw,1.6rem)]" : undefined}
            />
            {full && <p role="status" className="text-ink-soft mt-1 font-bold">盤子放滿了，換成面額大的錢</p>}
          </PracticeCard>
        }
      >
        {flat ? (
          <FlatPay product={product} price={price} coins={coins} onTakeCoin={remove} />
        ) : (
          <p>{product.name}，{price} 元</p>
        )}
      </PracticeStage>
    </GamePageTemplate>
  );
}
