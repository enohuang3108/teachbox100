"use client";

import World, { type WorldProps } from "@/components/practice/World";
import { introPlace } from "./place";

export interface IntroView {
  /** 正在看的面額；null 是全景 */
  value: number | null;
  /** 翻到背面 */
  back: boolean;
  /** 指到或按 Tab 停在哪一枚，它會浮起來一點 */
  hover: number | null;
}

export default function IntroWorld({ view, ...props }: WorldProps & { view: IntroView }) {
  return <World {...props} place={introPlace} state={view} />;
}
