"use client";

import { cn } from "@/lib/utils";
import { LiteCanvas as Canvas } from "@/lib/gl/LiteCanvas";
import { BOOT_URL } from "./generated/boot";
import { WORKER_SRC } from "./generated/worker-src";
import { cannon } from "./unit";

/** 城堡戰自己引擎的畫布：位置跟 CannonStage 裡 three.js 的畫布一樣（桌機鋪滿 svh；手機設定頁不畫 3D，遊戲中是上面 28rem） */
export function LiteCanvas({ started = false }: { started?: boolean }) {
  return (
    <Canvas
      unit={cannon}
      bootUrl={BOOT_URL}
      workerSrc={WORKER_SRC}
      className={cn("pointer-events-none absolute inset-x-0 top-0 h-svh min-h-[32rem] max-md:h-[28rem] max-md:min-h-0", !started && "max-md:hidden")}
    />
  );
}
