"use client";

import World, { type WorldProps } from "@/components/practice/World";
import { farmPlace } from "./place";

export interface FarmView {
  /** 每排幾隻 */
  a: number;
  /** 有幾排 */
  b: number;
  /** 排列圖；關掉時羊散開吃草，場景跟題目無關 */
  show: boolean;
  /** 設定頁的羊會低頭吃草，練習時站好不動 */
  live: boolean;
}

export default function FarmWorld({ view, ...props }: WorldProps & { view: FarmView }) {
  return <World {...props} place={farmPlace} state={view} />;
}
