"use client";

import { SEGMENTS, zoneOf } from "@/lib/noise/meter";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import type { MeadowLive } from "./MeadowWorld";

const ZONE_COLOR = {
  quiet: "bg-brand-green border-brand-green",
  ok: "bg-brand-yellow border-brand-yellow",
  loud: "bg-brand-red border-brand-red",
} as const;

/**
 * 畫不出 3D 時的音量柱，24 格跟草地上的柵欄是同一個刻度，紅旗一樣是上限。每格只切顏色（不動 layout），
 * 一秒 60 次更新才不會讓瀏覽器整頁重排。文字由上緣的output 唸，這裡整組藏起來。
 */
export function NoiseMeter({ live }: { live: MeadowLive }) {
  const [{ lit, limit }, setBars] = useState({ lit: 0, limit: live.limit });
  useEffect(() => {
    let raf = requestAnimationFrame(function tick() {
      const next = { lit: Math.round((live.level / 100) * SEGMENTS), limit: live.limit };
      setBars((was) => (was.lit === next.lit && was.limit === next.limit ? was : next));
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [live]);

  return (
    <div className="relative flex h-[68cqh] w-full max-w-[150cqh] items-end gap-1 md:gap-2" aria-hidden="true">
      {Array.from({ length: SEGMENTS }, (_, i) => {
        const on = i < lit;
        return (
          <div
            key={i}
            className={cn(
              "flex-1 rounded-sm border-2 md:rounded-md",
              on ? ZONE_COLOR[zoneOf(((i + 1) / SEGMENTS) * 100, limit)] : "bg-sand border-stone",
            )}
            // 柱子高度固定，只有顏色在變 —— 改 height 會觸發 layout
            style={{ height: `${30 + (i / SEGMENTS) * 70}%` }}
          />
        );
      })}
      {/* 朝左才落在比較矮的那一邊，不會跟亮起來的紅柱混在一起 */}
      <div className="bg-ink absolute bottom-0 w-1 -translate-x-1/2 rounded-full md:w-1.5" style={{ left: `${limit}%`, height: `calc(${30 + limit * 0.7}% + 2.5rem)` }}>
        <span className="bg-brand-red absolute top-0 right-full h-5 w-8 rounded-l-sm md:h-8 md:w-14" />
      </div>
    </div>
  );
}
