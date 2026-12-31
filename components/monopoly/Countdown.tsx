"use client";

import { cn } from "@/lib/utils";
import { Timer } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const TICK_MS = 250;

function format(remainingMs: number): string {
  const totalSec = Math.ceil(remainingMs / 1000);
  const mm = Math.floor(totalSec / 60);
  const ss = totalSec % 60;
  return `${mm}:${String(ss).padStart(2, "0")}`;
}

/**
 * 倒數計時膠囊（時間到結束條件專用）。
 * 依 endsAt（截止時刻 ms 時戳）每 250ms 重算剩餘時間，
 * 歸零時呼叫一次 onExpire 讓上層結束遊戲。
 */
export function Countdown({
  endsAt,
  pausedAt = null,
  onExpire,
  className,
}: {
  endsAt: number;
  /** 有值就停在這個時刻 */
  pausedAt?: number | null;
  onExpire: () => void;
  className?: string;
}) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, endsAt - (pausedAt ?? Date.now())),
  );
  const expired = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    expired.current = false;
    const tick = () => setRemaining(Math.max(0, endsAt - (pausedAt ?? Date.now())));
    tick();
    if (pausedAt !== null) return;
    const id = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(id);
  }, [endsAt, pausedAt]);

  useEffect(() => {
    if (remaining <= 0 && !expired.current) {
      expired.current = true;
      onExpireRef.current();
    }
  }, [remaining]);

  // 剩 60 秒內轉紅警示
  const urgent = remaining <= 60_000;

  return (
    <div
      className={cn(
        "flex h-10 items-center gap-1.5 rounded-full px-4 text-sm md:h-11 md:text-base font-bold tabular-nums ring-1 transition-colors duration-200",
        urgent
          ? "bg-brand-red text-paper ring-ink/10"
          : "bg-paper-warm text-ink ring-ink/[0.06]",
        className,
      )}
      title="剩餘時間"
      aria-label="剩餘時間"
    >
      <Timer className="size-[1.15em]" />
      {format(remaining)}
    </div>
  );
}
