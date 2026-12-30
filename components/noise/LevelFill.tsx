"use client";

import { zoneOf } from "@/lib/noise/meter";
import { levelOnRuler } from "@/lib/noise/sensitivity";
import { cn } from "@/lib/utils";
import { useEffect, useRef } from "react";
import type { MeadowLive } from "./MeadowWorld";

/** 敏感度刻度尺底下的現在音量，長到把手就是太吵。每一格直接改樣式，不經過 React */
export function LevelFill({ live, vertical }: { live: MeadowLive; vertical: boolean }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = requestAnimationFrame(function tick() {
      raf = requestAnimationFrame(tick);
      if (!bar.current) return;
      const { ruler, pad } = levelOnRuler(live.level);
      // 刻度兩頭的留白：橫的是卡片邊到第一格，直的是半個把手
      const edge = vertical ? "0.5rem" : "2.75rem";
      const gone = `calc((100% - 2 * ${edge}) * ${1 - ruler} + ${edge} * ${2 - pad})`;
      bar.current.style.transform = vertical ? `translateY(${gone})` : `translateX(calc(-1 * ${gone}))`;
      bar.current.dataset.zone = zoneOf(live.level, live.limit);
    });
    return () => cancelAnimationFrame(raf);
  }, [live, vertical]);
  return (
    <div aria-hidden className={cn("absolute overflow-hidden", vertical ? "-inset-y-2 inset-x-0 rounded-xl" : "-inset-x-[calc(2.75rem-1px)] inset-y-px rounded-2xl")}>
      <div
        ref={bar}
        data-level
        className="data-[zone=quiet]:bg-brand-green/45 data-[zone=ok]:bg-brand-yellow/60 data-[zone=loud]:bg-brand-red/60 size-full"
        style={{ transform: vertical ? "translateY(100%)" : "translateX(-100%)" }}
      />
    </div>
  );
}
