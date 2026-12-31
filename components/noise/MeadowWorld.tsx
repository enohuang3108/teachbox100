"use client";

import type { Engine, WorldHandle, WorldProps } from "@/components/practice/Spots";
import { useEffect, useRef, useState } from "react";

/** 麥克風每一格直接改寫這個物件，不經過 React */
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

export function MeadowWorld({ Engine, live, ...props }: WorldProps & { Engine: Engine; live: MeadowLive }) {
  const meadow = useRef<WorldHandle>(null);
  const [state] = useState(() => ({ ...live }));
  // 每一格看一次，變了才送給場景
  useEffect(() => {
    let id = 0, sent = "";
    const watch = () => {
      id = requestAnimationFrame(watch);
      const now = JSON.stringify(live);
      if (now === sent) return;
      sent = now;
      meadow.current?.call("hear", { ...live });
    };
    watch();
    return () => cancelAnimationFrame(id);
  }, [live]);
  return <Engine {...props} handle={meadow} state={state} />;
}
