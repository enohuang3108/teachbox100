"use client";

import type { PlacedCoin } from "@/components/practice/Money";
import type { Engine, WorldProps } from "@/components/practice/Spots";
import { coinSpots } from "@/components/shop/PayWorld";
import { useTall } from "@/components/shop/useTall";
import { useMemo } from "react";

export interface BalanceView {
  /** 左盤那枚錢的面額 */
  target: number;
  /** 右盤上的錢 */
  coins: PlacedCoin[];
  /** 錢包裡有的面額，照片先載入 */
  wallet: number[];
}

/** 等值換算：廣場上的大天平。右盤的錢點一下收回去 */
export function BalanceWorld({
  Engine,
  view,
  locked,
  onTakeCoin,
  ...props
}: Omit<WorldProps, "spots"> & { Engine: Engine; view: BalanceView; locked: boolean; onTakeCoin: (coin: PlacedCoin) => void }) {
  const [box, tall] = useTall(props.insets);
  const state = useMemo(() => tall === null ? null : ({ ...view, tall }), [view, tall]);
  return (
    <div ref={box} className="absolute inset-0">
      <Engine {...props} state={state} spots={coinSpots(props.shot, view.coins, locked, onTakeCoin)} />
    </div>
  );
}
