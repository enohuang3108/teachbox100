"use client";

import World, { type WorldProps } from "@/components/practice/World";
import { useTall } from "@/components/shop/useTall";
import { useMemo } from "react";
import { picnicPlace } from "./picnic-place";

/** 計算金錢：野餐布上的一堆錢 */
export default function PicnicWorld({
  coins,
  wallet,
  ...props
}: WorldProps & {
  /** 布上的面額；換題時給新的陣列 */
  coins: number[];
  /** 會出到的面額，照片先載入 */
  wallet: number[];
}) {
  const [box, tall] = useTall(props.insets);
  const state = useMemo(() => ({ coins, wallet, tall }), [coins, wallet, tall]);
  return (
    <div ref={box} className="absolute inset-0">
      <World {...props} place={picnicPlace} state={state} />
    </div>
  );
}
