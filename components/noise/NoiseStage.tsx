"use client";

import type { Zone } from "@/lib/noise/herd";
import { useInsets } from "@/lib/hooks/useInsets";
import { cn } from "@/lib/utils";
import { useState } from "react";
import type { Engine } from "@/components/practice/Spots";
import { MeadowWorld, type MeadowLive } from "./MeadowWorld";
import { NoiseMeter } from "./NoiseMeter";
import { ThresholdSlider } from "./ThresholdSlider";

const ZONE_TEXT: Record<Zone, string> = { quiet: "很安靜", ok: "還可以", loud: "太吵了" };

/**
 * 噪音計的舞台：草地鋪滿螢幕，現在多吵看草地前緣那排柵欄。
 * 畫不出 3D 時換成音量柱，敏感度照常能用。
 */
export function NoiseStage({
  Engine,
  started,
  zone,
  count,
  live,
  limit,
  onLimit,
}: {
  Engine: Engine;
  started: boolean;
  zone: Zone;
  count: number;
  live: MeadowLive;
  limit: number;
  onLimit: (limit: number) => void;
}) {
  const [frame, insets] = useInsets();
  const [flat, setFlat] = useState(false);
  const tally = count ? `草地上有 ${count} 隻動物` : "草地上還沒有動物";
  return (
    <div
      data-flat={flat || undefined}
      className={cn(
        "bg-paper @container relative isolate h-svh w-full overflow-clip [#game-stage:fullscreen_&]:h-dvh",
        // 手機的設定頁只有設定卡
        !started && "max-md:hidden",
      )}
    >
      {!flat && <MeadowWorld Engine={Engine} live={live} shot={started ? "play" : "setup"} insets={insets} onFail={() => setFlat(true)} />}
      <div
        ref={frame}
        className={cn(
          "pointer-events-none absolute [container-type:size]",
          started
            ? "top-[calc(env(safe-area-inset-top)+4rem)] right-17 bottom-4 left-3 md:inset-x-[4.75rem] md:top-4 md:bottom-3"
            : "top-24 right-[calc(var(--setup-w)+2rem)] bottom-32 left-4",
        )}
      >
        {flat && (
          <div className="flex size-full flex-col items-center justify-center gap-6">
            <NoiseMeter live={live} />
            {started && <p className="text-h2 text-ink">{tally}</p>}
          </div>
        )}
      </div>
      {started && (
        <>
          {/* 畫面上看柵欄與刻度尺的顏色就知道，這句只給報讀 */}
          <output aria-live="polite" className="sr-only">
            {ZONE_TEXT[zone]}
          </output>
          {!flat && <p className="sr-only">{tally}</p>}
          <div className="absolute top-[calc(env(safe-area-inset-top)+4.5rem)] right-2 flex h-[17rem] w-13 flex-col items-center md:top-44 md:right-3 md:bottom-4 md:h-auto">
            <ThresholdSlider vertical live={live} value={limit} onChange={onLimit} />
          </div>
        </>
      )}
    </div>
  );
}
