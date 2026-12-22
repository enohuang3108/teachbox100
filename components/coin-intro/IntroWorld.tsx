"use client";

import World, { type WorldProps } from "@/components/practice/World";
import { useSyncExternalStore } from "react";
import { introPlace } from "./place";

export interface IntroView {
  /** 正在看的面額；null 是全景 */
  value: number | null;
  /** 翻到背面 */
  back: boolean;
  /** 指到或按 Tab 停在哪一枚，它會浮起來一點 */
  hover: number | null;
}

const WIDE = introPlace(false);
const TALL = introPlace(true);
const upright = () => window.matchMedia("(orientation: portrait)");
const subscribe = (notify: () => void) => {
  const query = upright();
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

/** 直的螢幕一排掛兩張畫、橫的掛三張；轉向時整間重蓋（換 key） */
export default function IntroWorld({ view, ...props }: WorldProps & { view: IntroView }) {
  const tall = useSyncExternalStore(subscribe, () => upright().matches);
  return <World key={tall ? "tall" : "wide"} {...props} place={tall ? TALL : WIDE} state={view} />;
}
