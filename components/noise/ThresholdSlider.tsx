"use client";

import { TickSlider } from "@/components/atoms/TickSlider";
import { LevelFill } from "./LevelFill";
import type { MeadowLive } from "./MeadowWorld";
import { LAST, limitAt, sensitivityOf, wordAt } from "@/lib/noise/sensitivity";

/**
 * 「敏感度」刻度尺，用文字說現在多敏感，不給數字；同一種說法裡還能再微調一兩格。底下的顏色是現在的音量，碰到把手就是太吵。
 * 直的是遊玩時排在右邊圓鈕下面那一條，橫的放在設定卡裡。
 */
export function ThresholdSlider({ value, onChange, live, vertical = false }: { live: MeadowLive; value: number; onChange: (v: number) => void; vertical?: boolean }) {
  const at = sensitivityOf(value), text = wordAt(at);
  const slider = {
    value: at, min: 0, max: LAST, step: 1, majorEvery: 5, label: "敏感度", valueText: text,
    underlay: <LevelFill live={live} vertical={vertical} />,
    onChange: (i: number) => onChange(limitAt(i)),
  };
  if (!vertical) return <TickSlider {...slider} />;
  return (
    <div className="border-border bg-card flex h-full max-h-120 min-h-0 flex-col items-center gap-2 rounded-full border px-1.5 pt-4 pb-4 shadow-xs">
      <TickSlider {...slider} orientation="vertical" className="min-h-0 flex-1" />
      {/* 固定兩行高，換字時刻度尺才不會跟著伸縮 */}
      <span aria-hidden className="text-ink-soft flex h-[2lh] w-10 items-center justify-center text-center text-xs leading-tight font-bold">
        <span>{text.length > 3 ? <>{text.slice(0, 2)}<br />{text.slice(2)}</> : text}</span>
      </span>
    </div>
  );
}
