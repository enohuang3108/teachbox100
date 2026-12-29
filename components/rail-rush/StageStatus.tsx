import { useEffect, useRef, useState } from "react";
import { SUPPLY, costOf, shortOf, usesStone, type Game } from "@/lib/rail-rush/game";
import { cn } from "@/lib/utils";
import { MaterialIcon } from "./MaterialIcon";

export const CHIP = "rounded-full border-2 border-ink bg-card px-4 py-1 font-display text-body-lg font-extrabold text-ink";

export const MATERIAL_NAMES = { wood: "木頭", stone: "石頭" } as const;
/** 數字變了旁邊跳出 +4、−1 多久 */
const DELTA_MS = 1100;

/** 一種材料還有幾份；多了少了在旁邊跳一下，不夠鋪一段就變色 */
function Material({ kind, game }: { kind: keyof typeof MATERIAL_NAMES; game: Game }) {
  const count = game[kind];
  const before = useRef({ count, goal: game.goal, supplied: game.supplied });
  const [delta, setDelta] = useState<{ by: number; id: number } | null>(null);
  useEffect(() => {
    const { count: old, goal, supplied } = before.current;
    before.current = { count, goal: game.goal, supplied: game.supplied };
    // 換地圖時會補上開局那幾份，不是撿到的，不跳數字
    if (goal !== game.goal || old === count) return;
    // 鋪到補給車旁邊：花掉的一份不寫，只寫拿到多少
    const by = game.supplied && !supplied ? SUPPLY : count - old;
    setDelta((d) => ({ by, id: (d?.id ?? 0) + 1 }));
  }, [count, game.goal, game.supplied]);
  useEffect(() => {
    if (!delta) return;
    const id = setTimeout(() => setDelta(null), DELTA_MS);
    return () => clearTimeout(id);
  }, [delta]);
  return (
    <span className={cn("relative inline-flex items-center gap-1.5 rounded-full px-2", count < costOf(game)[kind] && "bg-warning-soft text-warning-ink")}>
      <span role="img" aria-label={`${MATERIAL_NAMES[kind]} ${count}`} className="inline-flex items-center gap-1.5">
        <MaterialIcon kind={kind} className="size-7" />
        <span className="tabular-nums">× {count}</span>
      </span>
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

/** 場景上緣：手上的材料，只有圖示和數量。第 1 關只有木頭 */
export function Materials({ game }: { game: Game }) {
  return (
    <div className={cn(CHIP, "inline-flex items-center justify-center gap-x-1 px-2")}>
      <Material kind="wood" game={game} />
      {usesStone(game.stage) && <Material kind="stone" game={game} />}
    </div>
  );
}

/** 畫面上不寫字的狀態，給螢幕報讀 */
export function SpokenStatus({ game, countdown, hold }: { game: Game; countdown: number; hold: number }) {
  const short = shortOf(game);
  const playing = game.status === "playing" && countdown === 0;
  return (
    <div className="sr-only">
      {playing && hold > 0 && <p>火車 {hold} 秒後出發</p>}
      <p role="status">{game.connected ? "軌道接好了" : short ? (short === "noWood" ? "木頭不夠，先砍樹" : "石頭不夠，先挖石頭") : ""}</p>
    </div>
  );
}
