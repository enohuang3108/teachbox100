"use client";

import type { Coin } from "@/lib/types/types";
import { cn } from "@/lib/utils";
import Image from "next/image";
import type { ReactNode } from "react";

/** 錢的高度（em）：硬幣照真的大小比例，鈔票縮到跟 50 元差不多高才排得進一行 */
const HEIGHT: Record<number, number> = { 1: 2.6, 5: 2.85, 10: 3.2, 50: 3.45 };
/** 鈔票照片的寬高比 */
const RATIO: Record<number, number> = { 100: 750 / 363, 200: 750 / 350, 500: 750 / 335, 1000: 750 / 326, 2000: 750 / 315 };

/** 100 元以上是鈔票 */
export const moneyName = (value: number) => `${value}元${value >= 100 ? "鈔票" : "硬幣"}`;

/** 一枚硬幣或一張鈔票的照片，大小跟著外層的字級（em）走 */
export function Money({ value, className }: { value: number; className?: string }) {
  const height = HEIGHT[value] ?? 3.1;
  const ratio = RATIO[value] ?? 1;
  return (
    <Image
      src={`/images/coins/${value}_back.webp`}
      alt={moneyName(value)}
      width={ratio > 1 ? 280 : 160}
      height={ratio > 1 ? Math.round(280 / ratio) : 160}
      draggable={false}
      style={{ height: `${height}em`, width: `${height * ratio}em` }}
      className={cn("max-w-none select-none", ratio > 1 ? "rounded-[0.2em]" : "rounded-full", className)}
    />
  );
}

/** 錢包：題目框裡可以拿的錢，一種一顆，點一下就拿一個 */
export function CoinWallet({ coins, onPick, className }: { coins: Coin[]; onPick: (coin: Coin) => void; className?: string }) {
  return (
    <div
      role="group"
      aria-label="錢包"
      className={cn(
        "flex flex-wrap items-center justify-center gap-x-[0.7em] gap-y-2 text-[clamp(0.95rem,1.3cqw,1.55rem)] md:justify-start",
        className,
      )}
    >
      {coins.map((coin) => (
        <button
          key={coin.value}
          type="button"
          aria-label={`選擇 ${coin.name}`}
          onClick={() => onPick(coin)}
          className="grid min-h-11 min-w-11 cursor-pointer touch-manipulation place-items-center transition-transform duration-press ease-out active:scale-[0.94] pointer-fine:hover:-translate-y-[3px]"
        >
          <Money value={coin.value} />
        </button>
      ))}
    </div>
  );
}

export interface PlacedCoin extends Coin {
  id: number;
}

/**
 * 托盤：拿出來的錢放這裡，點一下收回去。大小由外面給，錢越多縮得越小，不捲動也不溢出。
 * 不顯示加總，總共多少要學生自己算。
 */
export function CoinTray({
  coins,
  onRemove,
  label,
  empty,
  className,
}: {
  coins: PlacedCoin[];
  onRemove: (coin: PlacedCoin) => void;
  label: string;
  empty: ReactNode;
  className?: string;
}) {
  // 鈔票比硬幣佔位子，算成兩枚
  const load = coins.reduce((sum, c) => sum + (c.value >= 100 ? 2 : 1), 0);
  const size = load <= 8 ? 6.4 : load <= 15 ? 5 : load <= 28 ? 3.9 : load <= 48 ? 3 : 2.3;
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("rounded-[1.6rem] bg-[#8a5a38] pb-[0.9rem]", className)}
    >
      {/* 木托盤：上緣一圈亮面、下緣一條暗面，中間是凹下去的襯底 */}
      <div className="size-full rounded-[1.6rem] bg-[#c48f62] p-[0.8rem]">
        <div className="size-full rounded-[1rem] bg-[#8f9f8b] pt-[0.4rem]">
          <div className="[container-type:size] size-full rounded-[1rem] bg-[#a9b8a2]">
            <div
              className="flex size-full flex-wrap content-center items-center justify-center gap-[0.5em] overflow-hidden p-[0.6em]"
              style={{ fontSize: `clamp(0.5rem, ${size}cqmin, 2rem)` }}
            >
              {coins.length === 0 ? (
                <p className="text-body-lg max-w-[18em] text-center font-bold text-balance text-[#22203a]">{empty}</p>
              ) : (
                coins.map((coin) => (
                  <button
                    key={coin.id}
                    type="button"
                    aria-label={`移除 ${moneyName(coin.value)}`}
                    onClick={() => onRemove(coin)}
                    className="coin-drop cursor-pointer touch-manipulation transition-transform duration-press ease-out active:scale-[0.94]"
                  >
                    <Money value={coin.value} className="shadow-[0_0.18em_0_rgb(34_32_58/0.28)]" />
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
