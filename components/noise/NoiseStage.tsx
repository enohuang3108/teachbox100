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
// 三段大小跟著區間走，不隨音量連續縮放 —— 一直抖動的字反而讀不清
const ZONE_LOOK: Record<Zone, { pill: string; dot: string }> = {
  quiet: { pill: "scale-75", dot: "bg-brand-green" },
  ok: { pill: "scale-90", dot: "bg-brand-yellow" },
  loud: { pill: "scale-125 bg-danger-soft", dot: "bg-brand-red" },
};

/**
 * 噪音計的舞台：草地鋪滿螢幕，現在多吵寫在上緣的膠囊裡，音量是草地前緣那排柵欄。
 * 畫不出 3D 時換成音量柱，膠囊與敏感度照常能用。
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
            ? "top-[calc(env(safe-area-inset-top)+7rem)] right-17 bottom-4 left-3 md:inset-x-[4.75rem] md:top-16 md:bottom-3"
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
          <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+4rem)] flex justify-center md:top-4">
            <output
              aria-live="polite"
              className={cn(
                "border-border bg-card text-ink flex origin-top items-center gap-3 rounded-full border px-6 py-2 text-[clamp(1.5rem,2.8cqw,3.2rem)] leading-tight font-black shadow-sm transition-[transform,background-color] duration-(--duration-normal) ease-out motion-reduce:transition-none",
                ZONE_LOOK[zone].pill,
              )}
            >
              <span aria-hidden className={cn("size-[0.55em] rounded-full", ZONE_LOOK[zone].dot)} />
              {ZONE_TEXT[zone]}
            </output>
          </div>
          {!flat && <p className="sr-only">{tally}</p>}
          <div className="absolute top-[calc(env(safe-area-inset-top)+7rem)] right-2 flex h-[17rem] w-13 flex-col items-center md:top-44 md:right-3 md:bottom-4 md:h-auto">
            <ThresholdSlider vertical value={limit} onChange={onLimit} />
          </div>
        </>
      )}
    </div>
  );
}
