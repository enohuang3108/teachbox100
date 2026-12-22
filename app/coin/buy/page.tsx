"use client";

import { usePlacedCoins } from "@/components/coin/usePlacedCoins";
import type { SetupStep } from "@/components/organisms/StepSetup";
import { CoinWallet } from "@/components/practice/Money";
import { PracticeCard, PracticeStage } from "@/components/practice/PracticeStage";
import { usePractice } from "@/components/practice/usePractice";
import { FlatBuy } from "@/components/shop/Flat";
import type { CartItem } from "@/components/shop/labels";
import { MaxAmountSetting } from "@/components/shop/MaxAmountSetting";
import { MAX_CART, MAX_COINS, shelfQuestion } from "@/components/shop/questions";
import { GamePageTemplate } from "@/components/templates/GamePageTemplate";
import type { ShelfProduct } from "@/lib/coin/game";
import { AVAILABLE_COINS } from "@/lib/constants/game";
import { useStoredState } from "@/lib/hooks/useStoredState";
import { SlidersHorizontal } from "lucide-react";
import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";

// three.js 只在瀏覽器跑，也不進頁面的主程式
const BuyWorld = dynamic(() => import("@/components/shop/BuyWorld"), { ssr: false });

export default function CoinBuyPage() {
  const practice = usePractice();
  const [maxAmount, setMaxAmount] = useStoredState("maxAmount", 300);
  const [shelf, setShelf] = useState(() => shelfQuestion(300, true));
  const [cart, setCart] = useState<CartItem[]>([]);
  const nextKey = useRef(0);
  const { coins, total: paid, add, remove, clear } = usePlacedCoins();
  const [flat, setFlat] = useState(false);
  const total = cart.reduce((sum, { product }) => sum + product.currentPrice, 0);
  const view = useMemo(() => ({ shelf, cart, total, coins }), [shelf, cart, total, coins]);
  const cartFull = cart.length >= MAX_CART, coinsFull = coins.length >= MAX_COINS;

  const newQuestion = (preview = false) => {
    setShelf(shelfQuestion(maxAmount, preview));
    setCart([]);
    clear();
  };
  const put = (product: ShelfProduct) => {
    if (!cartFull) setCart((prev) => [...prev, { key: nextKey.current++, product }]);
  };
  const takeOut = (item: CartItem) => setCart((prev) => prev.filter(({ key }) => key !== item.key));

  // 付錯不清掉：可以改付的錢，也可以少買一樣
  const check = (animated: boolean) => {
    const off = paid - total;
    practice.judge(
      off === 0,
      off === 0
        ? { title: "付款成功！", detail: `買了 ${cart.length} 樣，一共 ${total} 元`, animated }
        : { title: off > 0 ? "付太多了" : "錢不夠", detail: `${off > 0 ? "多了" : "還少"} ${Math.abs(off)} 元`, animated },
      () => off === 0 && newQuestion(),
    );
  };

  const steps: SetupStep[] = [
    {
      key: "question",
      label: "出題",
      icon: SlidersHorizontal,
      summary: `一樣最高 ${maxAmount} 元`,
      content: <MaxAmountSetting title="賣多少錢的東西？" label="商品單價上限" value={maxAmount} onChange={setMaxAmount} />,
    },
  ];

  return (
    <GamePageTemplate
      page="coin-buy"
      practice={practice}
      steps={steps}
      questionKey={`${maxAmount}`}
      onNewQuestion={newQuestion}
    >
      <PracticeStage
        practice={practice}
        world={(stage) => (
          <BuyWorld
            {...stage}
            view={view}
            locked={practice.feedback !== null}
            onAdd={put}
            onTakeOut={takeOut}
            onTakeCoin={remove}
            onFail={() => {
              setFlat(true);
              stage.onFail();
            }}
          />
        )}
        card={
          <PracticeCard
            question="挑想買的東西放進籃子，再付剛好的錢"
            hint="要付多少看籃子前面的牌子；先拿面額大的，不夠再用小的補。"
            className="max-w-[max(64rem,72cqw)]"
            onSkip={() => newQuestion()}
            submit={{ label: "付款", disabled: cart.length === 0 || coins.length === 0, onSubmit: check }}
          >
            {/* 九種面額排成一行，題目框才不會擋到櫃台 */}
            <CoinWallet
              coins={AVAILABLE_COINS}
              onPick={(coin) => !coinsFull && add(coin)}
              className="gap-x-[0.5em] md:text-[clamp(0.8rem,1.08cqw,1.6rem)]"
            />
            {(cartFull || coinsFull) && (
              <p role="status" className="text-ink-soft mt-1 font-bold">
                {coinsFull ? "盤子放滿了，換成面額大的錢" : "籃子裝滿了，先把這些付掉"}
              </p>
            )}
          </PracticeCard>
        }
      >
        {flat && (
          <FlatBuy shelf={shelf} cart={cart} total={total} coins={coins} onAdd={put} onTakeOut={takeOut} onTakeCoin={remove} />
        )}
      </PracticeStage>
    </GamePageTemplate>
  );
}
