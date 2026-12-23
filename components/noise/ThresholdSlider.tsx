"use client";

import { TickSlider } from "@/components/atoms/TickSlider";

/** 太吵的門檻能調的範圍 */
const MIN = 20, MAX = 95;

/**
 * 「敏感度」刻度尺。存的是「太吵的門檻」，畫面上反過來給老師看：
 * 越高 = 越敏感 = 門檻越低，一點聲音就算太吵。刻度每 5 一格、每 25 加深。
 * 直的是遊玩時排在右邊圓鈕下面那一條，橫的放在設定卡裡。
 */
export function ThresholdSlider({ value, onChange, vertical = false }: { value: number; onChange: (v: number) => void; vertical?: boolean }) {
  // 門檻與敏感度互為反向：同一個範圍裡鏡射。只停在 5 的倍數；舊存檔可能留著 67 這種值，顯示時一併對齊
  const sensitivity = Math.round((MIN + MAX - value) / 5) * 5;
  const slider = {
    value: sensitivity, min: MIN, max: MAX, step: 5, tickEvery: 5, majorEvery: 25, label: "敏感度",
    onChange: (v: number) => onChange(MIN + MAX - v),
  };
  if (!vertical) return <TickSlider {...slider} />;
  return (
    <div className="border-border bg-card flex h-full max-h-120 min-h-0 flex-col items-center gap-2 rounded-full border px-1.5 pt-4 pb-3 shadow-xs">
      <TickSlider {...slider} orientation="vertical" className="min-h-0 flex-1" />
      <span aria-hidden className="text-ink-soft text-center text-xs leading-tight font-bold">
        敏感度
        <br />
        {sensitivity}
      </span>
    </div>
  );
}
