import { useEffect, useMemo, useState } from "react";
import { onBoard, placeableCells, shortOf, type Cell, type Game } from "@/lib/rail-rush/game";
import { MaterialIcon } from "./MaterialIcon";
import { MATERIAL_NAMES } from "./StageStatus";
import { pointStyle } from "./view";

/** 提示出現多久；材料不夠又多久沒動作才再提示一次 */
const SHOW_MS = 6000;
const STUCK_MS = 10_000;
/** 泡泡底下的尖角，跟拆鐵軌的確認共用 */
export const BUBBLE =
  "absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+0.75rem)] rounded-2xl bg-paper shadow-lg after:absolute after:top-full after:left-1/2 after:-mt-px after:h-4 after:w-6 after:-translate-x-1/2 after:bg-paper after:[clip-path:path('M0,0H24L14.8,13.6Q12,17.6,9.2,13.6Z')]";

type Kind = "wood" | "stone";
/** 離軌道盡頭最近、泡泡不會蓋到「＋」的一棵樹或一格石頭 */
function nearest(game: Game, kind: Kind): Cell | null {
  const end = game.path[game.path.length - 1], open = placeableCells(game);
  const far = ({ cell }: { cell: Cell }) =>
    Math.abs(cell.x - end.x) + Math.abs(cell.y - end.y) + (open.some((c) => Math.abs(c.x - cell.x) < 2 && cell.y > c.y && cell.y - c.y < 4) ? 100 : 0);
  const all = game.obstacles.filter((o) => o.kind === (kind === "wood" ? "tree" : "rock") && onBoard(game.stage, o.cell) && o.cell.x < game.goal.x + 1);
  return all.length ? all.reduce((a, b) => (far(b) < far(a) ? b : a)).cell : null;
}

/**
 * 在一棵樹或一格石頭上面放材料圖示，告訴學生去哪裡拿。第 1 關教木頭、第 2 關教石頭；
 * 答題或過幾秒就收掉。材料用完又一直沒動作時，再提示缺的那一種。
 */
export function ResourceHint({ game, active, busy }: { game: Game; active: boolean; busy: boolean }) {
  const [shown, setShown] = useState<{ kind: Kind; cell: Cell } | null>(null);
  const show = (kind: Kind) => {
    const cell = nearest(game, kind);
    setShown(cell && { kind, cell });
  };
  const first: Kind | null = game.stage === 1 ? "wood" : game.stage === 2 ? "stone" : null;
  useEffect(() => {
    if (!active) return setShown(null);
    if (first) show(first);
    // 每一局開始提示一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, game.goal]);

  const short = shortOf(game);
  useEffect(() => {
    if (!active || busy || !short) return;
    const id = setTimeout(() => show(short === "noWood" ? "wood" : "stone"), STUCK_MS);
    return () => clearTimeout(id);
    // 有動作就從頭算；提示過一次，要再動作過才會有下一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, busy, game]);

  useEffect(() => {
    if (!shown) return;
    const id = setTimeout(() => setShown(null), SHOW_MS);
    return () => clearTimeout(id);
  }, [shown]);
  const gone = useMemo(() => !!shown && !game.obstacles.some((o) => o.cell.x === shown.cell.x && o.cell.y === shown.cell.y), [game, shown]);
  if (!shown || !active || busy || gone) return null;
  // 問要不要拆鐵軌時先收起來，兩個泡泡才不會疊在一起（確認泡泡是前面的兄弟節點）
  return (
    <div
      role="img"
      aria-label={shown.kind === "wood" ? `砍樹拿${MATERIAL_NAMES.wood}` : `挖石頭拿${MATERIAL_NAMES.stone}`}
      data-hint={shown.kind}
      className={`${BUBBLE} pointer-events-none animate-in fade-in zoom-in-95 p-2 [[data-pull-ask]~&]:hidden duration-enter motion-reduce:animate-none`}
      style={pointStyle(shown.cell, shown.kind === "wood" ? 1.2 : 0.7)}
    >
      <MaterialIcon kind={shown.kind} className="size-[clamp(1.75rem,3.4cqw,3.5rem)]" />
    </div>
  );
}
