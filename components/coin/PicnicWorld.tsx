"use client";

import type { Engine, WorldProps } from "@/components/practice/Spots";
import { useTall } from "@/components/shop/useTall";
import { useMemo } from "react";

/** 計算金錢：野餐布上的一堆錢 */
export function PicnicWorld({
  Engine,
  coins,
  wallet,
  ...props
}: WorldProps & {
  Engine: Engine;
  /** 布上的面額；換題時給新的陣列 */
  coins: number[];
  /** 會出到的面額，照片先載入 */
  wallet: number[];
}) {
  const [box, tall] = useTall(props.insets);
  const state = useMemo(() => tall === null ? null : ({ coins, wallet, tall }), [coins, wallet, tall]);
  return (
    <div ref={box} className="absolute inset-0">
      <Engine {...props} state={state} />
    </div>
  );
}
