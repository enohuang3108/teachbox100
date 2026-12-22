"use client";

import { moneyName, type PlacedCoin } from "@/components/practice/Money";
import World, { type WorldProps } from "@/components/practice/World";
import { cn } from "@/lib/utils";
import { useMemo } from "react";
import { SPOT } from "./labels";
import { payPlace } from "./place";
import { useTall } from "./useTall";

export interface PayView {
  /** 商品的代號 */
  id: string;
  price: number;
  coins: PlacedCoin[];
  /** 錢包裡有哪些面額 */
  wallet: number[];
}

/** 付款：櫃台上的商品、價格牌與放錢的斜盤。盤上的錢點一下收回去 */
export default function PayWorld({
  view,
  locked,
  onTakeCoin,
  ...props
}: Omit<WorldProps, "spots"> & { view: PayView; locked: boolean; onTakeCoin: (coin: PlacedCoin) => void }) {
  const [box, tall] = useTall(props.insets);
  const state = useMemo(() => ({ ...view, tall }), [view, tall]);
  return (
    <div ref={box} className="absolute inset-0">
      <World {...props} place={payPlace} state={state} spots={coinSpots(props.shot, view.coins, locked, onTakeCoin)} />
    </div>
  );
}

/** 盤上每一枚錢一顆按鈕；設定頁的盤子是空的，不用放 */
export const coinSpots = (shot: string, coins: PlacedCoin[], locked: boolean, onTake: (coin: PlacedCoin) => void) =>
  shot === "play"
    ? coins.map((coin) => ({
        key: `coin:${coin.id}`,
        label: `移除 ${moneyName(coin.value)}`,
        onPress: () => onTake(coin),
        disabled: locked,
        className: cn(SPOT, "cursor-pointer"),
      }))
    : [];
