"use client";

import type { PlacedCoin } from "@/components/practice/Money";
import { sumValues } from "@/lib/coin/game";
import type { Coin } from "@/lib/types/types";
import { useRef, useState } from "react";

/** 學生從錢包拿出來的錢：拿一個、收回一個、全部清掉 */
export function usePlacedCoins() {
  const [coins, setCoins] = useState<PlacedCoin[]>([]);
  const nextId = useRef(0);
  return {
    coins,
    total: sumValues(coins),
    add: ({ value, name }: Coin) => setCoins((prev) => [...prev, { value, name, id: nextId.current++ }]),
    remove: (coin: PlacedCoin) => setCoins((prev) => prev.filter((c) => c.id !== coin.id)),
    clear: () => setCoins([]),
  };
}
