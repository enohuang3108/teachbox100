import { useEffect, useRef, useState } from "react";
import { Axe, Pickaxe } from "lucide-react";
import { RULES, railsLeft, shortOf, type Game } from "@/lib/rail-rush/game";
import { cn } from "@/lib/utils";
import { MaterialIcon } from "./MaterialIcon";

export const CHIP = "rounded-full border-2 border-ink bg-card px-4 py-1 font-display text-body-lg font-extrabold text-ink";

const NAMES = { wood: "木材", stone: "石頭" } as const;
/** 數字變了旁邊跳出 +1、−1 多久 */
const DELTA_MS = 1100;

/** 一種材料還有幾份；多了少了在旁邊跳一下，不夠鋪一段就變色 */
function Material({ kind, game }: { kind: keyof typeof NAMES; game: Game }) {
  const count = game[kind];
  const before = useRef({ count, goal: game.goal });
  const [delta, setDelta] = useState<{ by: number; id: number } | null>(null);
  useEffect(() => {
    const { count: old, goal } = before.current;
    before.current = { count, goal: game.goal };
    // 換地圖時材料重算，不是花掉的
    if (goal !== game.goal || old === count) return;
    setDelta((d) => ({ by: count - old, id: (d?.id ?? 0) + 1 }));
  }, [count, game.goal]);
  useEffect(() => {
    if (!delta) return;
    const id = setTimeout(() => setDelta(null), DELTA_MS);
    return () => clearTimeout(id);
  }, [delta]);
  const out = count < RULES[game.level].rail[kind];
  return (
    <span className={cn("relative inline-flex items-center gap-1.5 rounded-full px-2", out && "bg-warning-soft text-warning-ink")}>
      <MaterialIcon kind={kind} className="size-7" />
      <span className="tabular-nums">{`${NAMES[kind]} × ${count}`}</span>
      {delta && (
        <span
          key={delta.id}
          aria-hidden
          className={cn(
            "rail-delta absolute top-full right-0 rounded-full px-2 text-body font-extrabold tabular-nums",
            delta.by > 0 ? "bg-success-soft text-success-ink" : "bg-danger-soft text-danger-ink",
          )}
        >
          {delta.by > 0 ? `+${delta.by}` : `−${-delta.by}`}
        </span>
      )}
    </span>
  );
}

/** 手上的材料，和鋪一段鐵軌要花什麼。簡單模式不用材料 */
export function Materials({ game }: { game: Game }) {
  const { rail } = RULES[game.level];
  const kinds = (["wood", "stone"] as const).filter((kind) => rail[kind] > 0);
  if (!kinds.length) return null;
  return (
    <div className={cn(CHIP, "inline-flex flex-wrap items-center justify-center gap-x-1 px-2")}>
      {kinds.map((kind) => <Material key={kind} kind={kind} game={game} />)}
      <span
        role="img"
        aria-label={`鋪 1 段鐵軌要 ${kinds.map((kind) => `${rail[kind]} ${NAMES[kind]}`).join("和 ")}`}
        className="ml-1 inline-flex items-center gap-1 border-l-2 border-border pr-2 pl-3"
      >
        <span aria-hidden>鋪 1 段用</span>
        {kinds.map((kind, i) => (
          <span key={kind} aria-hidden className="inline-flex items-center gap-1">
            {i > 0 && "＋"}
            <MaterialIcon kind={kind} className="size-7" />
          </span>
        ))}
      </span>
    </div>
  );
}

/** 場景上緣的狀態標籤：材料、還差幾格、幾秒後出發。單人在大螢幕，多人在平板 */
export function StageStatus({ game, countdown, hold }: { game: Game; countdown: number; hold: number }) {
  const short = shortOf(game);
  const left = railsLeft(game);
  return (
    <>
      <Materials game={game} />
      <p className={CHIP}>{game.connected ? "軌道接好了！" : left === null ? "被圍住了，到不了車站" : `還要鋪 ${left} 格`}</p>
      {countdown === 0 && hold > 0 && game.status === "playing" && <p className={CHIP}>火車 {hold} 秒後出發</p>}
      {short && game.status === "playing" && !game.connected && (
        <p className={cn(CHIP, "inline-flex items-center gap-1 bg-warning-soft text-warning-ink")}>
          {short === "noWood" ? <Axe aria-hidden className="size-5" /> : <Pickaxe aria-hidden className="size-5" />}
          {short === "noWood" ? "木材不夠，先砍樹" : "石頭不夠，先挖石頭"}
        </p>
      )}
    </>
  );
}
