"use client";

import World, { type WorldProps } from "@/components/practice/World";
import { clockPlace } from "./place";

export interface ClockView {
  /** 0–23 */
  hour: number;
  minute: number;
  /** 鐘面外圈標 0、5、10…分 */
  minutes: boolean;
  /** 老師正在拖滑桿，指針直接跟著走 */
  dragging: boolean;
}

export default function ClockWorld({ view, ...props }: WorldProps & { view: ClockView }) {
  return <World {...props} place={clockPlace} state={view} />;
}
