"use client";

import type { PlacedCoin } from "@/components/practice/Money";
import World, { type WorldProps } from "@/components/practice/World";
import { coinSpots } from "@/components/shop/PayWorld";
import { useTall } from "@/components/shop/useTall";
import { useMemo } from "react";
import { tillPlace } from "./till-place";

export interface TillView {
  price: number;
  /** 客人付的面額；換題時給新的陣列 */
  money: number[];
  /** 木盤裡要找的錢 */
  coins: PlacedCoin[];
  /** 抽屜裡有的面額，照片先載入 */
  drawer: number[];
}

/** 找零：收銀台。木盤裡的錢點一下收回去 */
export default function TillWorld({
  view,
  locked,
  onTakeCoin,
  ...props
}: Omit<WorldProps, "spots"> & { view: TillView; locked: boolean; onTakeCoin: (coin: PlacedCoin) => void }) {
  const [box, tall] = useTall(props.insets);
  const state = useMemo(() => ({ ...view, tall }), [view, tall]);
  return (
    <div ref={box} className="absolute inset-0">
      <World {...props} place={tillPlace} state={state} spots={coinSpots(props.shot, view.coins, locked, onTakeCoin)} />
    </div>
  );
}
