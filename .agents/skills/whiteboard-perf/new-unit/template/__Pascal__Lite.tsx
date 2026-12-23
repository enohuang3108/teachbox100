"use client";

import { useEffect } from "react";
import { LiteCanvas } from "@/lib/gl/LiteCanvas";
import { useLiteEngine } from "@/lib/gl/use-lite-engine";
import type { Insets } from "@/lib/hooks/useInsets";
import { cn } from "@/lib/utils";
import { BOOT_SRC, WORKER_SRC } from "./generated/worker-src";
import { __camel__ } from "./unit";

/** 頁面主體用 props 收這個元件，不要直接 import：WORKER_SRC 很大，只能跟著這一頁 */
export interface __Pascal__SceneProps {
  /** 加一就跳一下 */
  hops: number;
  insets: Insets;
  /** 拿不到 OffscreenCanvas、WebGL2，或顯示卡被收走：頁面改用平面版 */
  onFail?: () => void;
}

/** 不畫畫布，只接上已經開好的 worker，把狀態用訊息送過去 */
export default function __Pascal__Lite({ hops, insets, onFail }: __Pascal__SceneProps) {
  const state = useLiteEngine(__camel__, WORKER_SRC, insets, { onFail });
  useEffect(() => { if (hops) state.current?.worker.postMessage({ type: "hop" }); }, [hops, state]);
  return null;
}

/** 畫布：伺服器 HTML 就有，所以要放在 hydrated 判斷外面。大小跟 unit.ts 的 view 對得上 */
export function __Pascal__Canvas({ started = false }: { started?: boolean }) {
  return (
    <LiteCanvas
      unit={__camel__}
      bootSrc={BOOT_SRC}
      workerSrc={WORKER_SRC}
      className={cn("pointer-events-none absolute inset-x-0 top-0 h-svh min-h-[32rem]", !started && "max-md:hidden")}
    />
  );
}
