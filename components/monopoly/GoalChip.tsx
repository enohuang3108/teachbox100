"use client";

import { Target } from "lucide-react";
import { useMonopolyStore } from "@/lib/monopoly/store";
import { Countdown } from "./Countdown";

/** 這一局還剩多少時間，或要賺到多少錢 */
export function GoalChip() {
  const { game, pausedAt, endIfTimeUp } = useMonopolyStore();
  if (game?.phase !== "playing") return null;
  const end = game.settings.endCondition;
  if (end.type === "time" && game.startedAt !== null) {
    return <Countdown endsAt={game.startedAt + end.minutes * 60_000} pausedAt={pausedAt} onExpire={endIfTimeUp} />;
  }
  if (end.type !== "moneyGoal") return null;
  return (
    <div
      className="flex h-10 items-center gap-1.5 rounded-full bg-paper-warm px-4 text-sm md:h-11 md:text-base font-bold tabular-nums text-brand-green ring-1 ring-ink/[0.06]"
      title="目標金額"
      aria-label="目標金額"
    >
      <Target className="h-4 w-4" />${end.amount.toLocaleString()}
    </div>
  );
}
