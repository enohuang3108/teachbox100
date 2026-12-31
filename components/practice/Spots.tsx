"use client";

import type { Insets } from "@/lib/hooks/useInsets";
import { cn } from "@/lib/utils";
import { useState, type ComponentType, type MouseEvent, type Ref } from "react";

/** 場景裡點得到的東西：引擎算出它在畫面上的框，這裡疊一顆真的按鈕 */
export interface Spot {
  key: string;
  label: string;
  onPress: (event: MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  className?: string;
}
/** 引擎算好的框：左上與右下，畫布左上角起算的 px */
export type SpotList = [key: string, x0: number, y0: number, x1: number, y1: number][];

export interface WorldProps {
  /** 設定頁還是練習中；鍵是 place 的 shots */
  shot: string;
  insets: Insets;
  /** 由 false 變 true 時，場景裡的人和羊一起歡呼 */
  cheer?: boolean;
  spots?: Spot[];
  /** 畫不出 3D，或顯示卡中途收走 */
  onFail: () => void;
}
/** 直接叫場景做一件事（拖商品）：place 回傳的方法名稱與參數 */
export interface WorldHandle {
  call: (method: string, ...args: unknown[]) => void;
}
/** 畫這個世界的元件：正式網址是自己的引擎（components/practice-lite/LiteWorld.tsx），/three/<單元> 是 three.js（World.tsx） */
export interface EngineProps extends WorldProps {
  /** 原封不動交給 place.set */
  /** 場景要擺成什麼樣；null 是還不知道（版面還沒量到），先不動 */
  state: unknown;
  /** 框變了就叫，自己疊東西的單元用（購物籃） */
  onSpots?: (list: SpotList) => void;
  handle?: Ref<WorldHandle>;
}
export type Engine = ComponentType<EngineProps>;

function createSpots() {
  let boxes = new Map<string, number[]>();
  const held = new Map<string, { element: HTMLElement; origin?: string }>();
  const put = (key: string) => {
    const { element, origin } = held.get(key)!;
    const box = boxes.get(key);
    const [left, top] = (origin && boxes.get(origin)) || [0, 0];
    element.style.visibility = box ? "" : "hidden";
    if (!box) return;
    const [x0, y0, x1, y1] = box;
    Object.assign(element.style, { transform: `translate(${x0 - left}px,${y0 - top}px)`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
  };
  return {
    update(list: SpotList) {
      boxes = new Map(list.map(([key, ...box]) => [key, box]));
      held.forEach((_, key) => put(key));
    },
    /** 掛在 absolute top-0 left-0 的元素上，它就跟著場景裡的東西走。origin：包在另一個跟著走的元素裡時，是那一個的 key */
    follow: (key: string, origin?: string) => (element: HTMLElement | null) => {
      if (!element) return;
      held.set(key, { element, origin });
      put(key);
      return () => void held.delete(key);
    },
  };
}
export function useSpots() {
  const [spots] = useState(createSpots);
  return spots;
}

export function SpotButtons({ spots, follow }: { spots?: Spot[]; follow: ReturnType<typeof createSpots>["follow"] }) {
  return spots?.map(({ key, label, onPress, disabled, className }) => (
    <button
      key={key}
      ref={follow(key)}
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onPress}
      className={cn("absolute top-0 left-0 rounded-xl outline-offset-2", className)}
    />
  ));
}
