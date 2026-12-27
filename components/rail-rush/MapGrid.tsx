import { memo } from "react";
import { COLS, MARGIN_X, MARGIN_Y, ROWS, key, placeableCells, playable, shortOf, type Cell, type Game } from "@/lib/rail-rush/game";
import { cn } from "@/lib/utils";
import { THEMES } from "./themes";
import { cellRect, gridStyle } from "./view";

const WIDE = COLS + 2 * MARGIN_X;
const CELLS: Cell[] = Array.from({ length: WIDE * (ROWS + 2 * MARGIN_Y) }, (_, i) => ({
  x: (i % WIDE) - MARGIN_X,
  y: Math.floor(i / WIDE) - MARGIN_Y,
}));

/** 蓋在 3D 棋盤上的透明按鈕：樹、石頭、可以放鐵軌的格子。放在有 `@container` 的地圖框裡 */
export const MapGrid = memo(function MapGrid({
  game,
  visible,
  busy,
  onTap,
}: {
  game: Game;
  visible: boolean;
  /** 有人正在做的障礙 id：點不了 */
  busy?: Set<number>;
  onTap: (cell: Cell) => void;
}) {
  const placeable = new Set(placeableCells(game).map(key));
  const obstacles = new Map(game.obstacles.map((o) => [key(o.cell), o]));
  const short = shortOf(game) !== null;
  return (
    <div role="group" aria-label="地圖" className={cn("absolute", !visible && "invisible")} style={gridStyle}>
      {CELLS.map((cell) => {
        const obstacle = obstacles.get(key(cell));
        const open = placeable.has(key(cell));
        if ((!obstacle && !open) || !playable(game.level, cell)) return null;
        const what = obstacle ? (obstacle.kind === "tree" ? "樹" : "石頭") : "放鐵軌";
        const taken = !!obstacle && !!busy?.has(obstacle.id);
        return (
          <button
            key={key(cell)}
            type="button"
            disabled={taken}
            aria-label={`第 ${cell.y + MARGIN_Y + 1} 列第 ${cell.x + MARGIN_X + 1} 欄 ${what}${taken ? "，有人在做" : ""}`}
            data-cell={obstacle?.kind ?? "open"}
            className={cn(
              "absolute touch-manipulation rounded-lg outline-none focus-visible:ring-4 focus-visible:ring-ring",
              open
                ? cn(
                    "z-10 grid place-items-center border-[clamp(2px,0.3cqw,5px)] font-display text-[clamp(1rem,2.6cqw,2.5rem)] leading-none font-extrabold",
                    short ? "border-stone text-stone" : THEMES[game.theme].pale ? "border-ink text-ink" : "border-card text-card",
                  )
                : !taken && "hover:bg-card/25 active:bg-card/40",
            )}
            style={cellRect(cell)}
            onClick={() => onTap(cell)}
          >
            {open && <span aria-hidden>＋</span>}
            {/* 樹冠畫得比格子高，點樹冠也要算它；只蓋到上一格的下緣，不碰到它的中心 */}
            {obstacle?.kind === "tree" && <span aria-hidden className="absolute inset-x-[10%] bottom-full h-[40%]" />}
          </button>
        );
      })}
    </div>
  );
});
