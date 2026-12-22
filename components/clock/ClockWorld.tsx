"use client";

import type { Engine, WorldProps } from "@/components/practice/Spots";

export interface ClockView {
  /** 0–23 */
  hour: number;
  minute: number;
  /** 鐘面外圈標 0、5、10…分 */
  minutes: boolean;
  /** 老師正在拖滑桿，指針直接跟著走 */
  dragging: boolean;
}

export function ClockWorld({ Engine, view, ...props }: WorldProps & { Engine: Engine; view: ClockView }) {
  return <Engine {...props} state={view} />;
}
