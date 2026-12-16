"use client";

import { PasswordLock } from "@/components/ultimate-password/WinCelebration";
import type { NumberRange } from "@/lib/ultimate-password/game";
import { useEffect, useMemo, useState } from "react";

/** 每一步縮小範圍停多久 */
const STEP_MS = 1500;

/**
 * 設定頁左邊：密碼鎖＋一條數線，用老師設的範圍示範「猜錯了範圍就縮小」，縮到只剩密碼就從頭再來。
 * 減少動態時停在整段範圍不動。
 */
export function PasswordScene({ low, high, minutes }: NumberRange & { minutes: number }) {
  const steps = useMemo(() => narrowing(low, high), [low, high]);
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setI((n) => (n + 1) % steps.length), STEP_MS);
    return () => window.clearInterval(timer);
  }, [steps]);
  const range = steps[i];

  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-[clamp(1.5rem,4vh,3rem)]">
      <div className="relative size-[clamp(9rem,26vh,15rem)]">
        <PasswordLock still />
      </div>

      <div className="w-full px-6">
        <p className="text-h2 text-ink mb-6 text-center font-bold tabular-nums">
          {range.low === range.high ? `密碼就是 ${range.low}！` : `密碼在 ${range.low} 到 ${range.high} 之間`}
        </p>
        <RangeRuler bounds={{ low, high }} range={range} />
      </div>

      {minutes > 0 && (
        <p className="bg-card text-ink border-ink/10 rounded-full border px-5 py-2 font-semibold">
          限時 {minutes} 分鐘，時間到就爆炸
        </p>
      )}
    </div>
  );
}

/** 一路猜偏一點、範圍一路縮小，最後剩一個數字 */
function narrowing(low: number, high: number): NumberRange[] {
  const secret = Math.round(low + (high - low) * 0.62);
  const steps: NumberRange[] = [{ low, high }];
  let range = { low, high };
  while (range.high > range.low && steps.length < 7) {
    // 每次猜在剩下範圍的四成處，偏離密碼就縮掉那一側
    const guess = Math.round(range.low + (range.high - range.low) * 0.4);
    range = guess < secret ? { low: guess + 1, high: range.high } : guess > secret ? { low: range.low, high: guess - 1 } : { low: secret, high: secret };
    steps.push(range);
  }
  return steps;
}

/** 數線：整段是設定的範圍，黃色那段是密碼還可能在的地方。設定頁示範與遊戲中共用 */
export function RangeRuler({ bounds, range }: { bounds: NumberRange; range: NumberRange }) {
  const at = (n: number) => `${((n - bounds.low) / Math.max(1, bounds.high - bounds.low)) * 100}%`;
  return (
    <div aria-hidden className="w-full">
      <div className="relative h-4">
        <div className="bg-card border-ink/15 absolute inset-0 rounded-full border" />
        <div
          className="bg-primary absolute inset-y-0 min-w-4 rounded-full transition-[left,right] duration-(--duration-slow) ease-out"
          style={{ left: at(range.low), right: `calc(100% - ${at(range.high)})` }}
        />
      </div>
      <div className="text-ink-soft text-body-lg mt-3 flex justify-between font-semibold tabular-nums">
        <span>{bounds.low}</span>
        <span>{bounds.high}</span>
      </div>
    </div>
  );
}
