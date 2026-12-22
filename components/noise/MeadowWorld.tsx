"use client";

import World, { type WorldProps } from "@/components/practice/World";
import { meadowPlace } from "./place";

/** 麥克風每一格直接改寫這個物件，不經過 React；3D 那邊自己每一格讀 */
export interface MeadowLive {
  count: number;
  /** 太吵了，動物抬頭警戒 */
  alert: boolean;
  /** 嚇跑過幾次 */
  scares: number;
  /** 還在設定頁：擺幾隻示範 */
  demo: boolean;
  level: number;
  limit: number;
}

export default function MeadowWorld({ view, ...props }: WorldProps & { view: { live: MeadowLive } }) {
  return <World {...props} place={meadowPlace} state={view} />;
}
