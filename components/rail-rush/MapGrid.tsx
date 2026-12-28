import { memo, useEffect, useState } from "react";
import { X } from "lucide-react";
import { COLS, MARGIN_X, MARGIN_Y, ROWS, key, placeableCells, removable, shortOf, RULES, type Cell, type Game } from "@/lib/rail-rush/game";
import { cn } from "@/lib/utils";
import { MaterialIcon } from "./MaterialIcon";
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
  onPull,
}: {
  game: Game;
  visible: boolean;
  /** 有人正在做的障礙 id：點不了 */
  busy?: Set<number>;
  onTap: (cell: Cell) => void;
  /** 拆掉盡頭那段鐵軌 */
  onPull: (cell: Cell) => void;
}) {
  const placeable = new Set(placeableCells(game).map(key));
  const obstacles = new Map(game.obstacles.map((o) => [key(o.cell), o]));
  const short = shortOf(game) !== null;
  const last = removable(game);
  const { rail } = RULES[game.level];
  const cost = (["wood", "stone"] as const).filter((kind) => rail[kind] > 0);
  return (
    <div role="group" aria-label="地圖" className={cn("absolute", !visible && "invisible")} style={gridStyle}>
      {CELLS.map((cell) => {
        const obstacle = obstacles.get(key(cell));
        const open = placeable.has(key(cell));
        if (!obstacle && !open) return null;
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
                    "z-10 flex flex-col items-center justify-center border-[clamp(2px,0.3cqw,5px)] font-display text-[clamp(1rem,2.6cqw,2.5rem)] leading-none font-extrabold",
                    short ? "border-stone text-stone" : THEMES[game.theme].pale ? "border-ink text-ink" : "border-card text-card",
                  )
                : !taken && "hover:bg-card/25 active:bg-card/40",
            )}
            style={cellRect(cell)}
            onClick={() => onTap(cell)}
          >
            {open && <span aria-hidden>＋</span>}
            {open && cost.length > 0 && (
              <span aria-hidden className="flex">
                {/* 缺的那一種淡掉 */}
                {cost.map((kind) => <MaterialIcon key={kind} kind={kind} className={cn("size-[clamp(0.75rem,1.6cqw,1.6rem)]", game[kind] < rail[kind] && "opacity-35")} />)}
              </span>
            )}
            {/* 樹冠畫得比格子高，點樹冠也要算它；只蓋到上一格的下緣，不碰到它的中心 */}
            {obstacle?.kind === "tree" && <span aria-hidden className="absolute inset-x-[10%] bottom-full h-[40%]" />}
          </button>
        );
      })}
      {last && <PullButton key={key(last)} cell={last} onPull={onPull} />}
    </div>
  );
});

/** 剛鋪好多久之後才拆得掉：連點兩下「＋」時，第二下不會把剛鋪的拆了 */
const SAFE_MS = 700;
/** 盡頭那段鐵軌上的拆除鈕，要點中間的圓才算，點旁邊的「＋」偏一點不會誤拆 */
function PullButton({ cell, onPull }: { cell: Cell; onPull: (cell: Cell) => void }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), SAFE_MS);
    return () => clearTimeout(id);
  }, []);
  return (
    <div className="pointer-events-none absolute z-10 grid place-items-center" style={cellRect(cell)}>
      <button
        type="button"
        disabled={!ready}
        data-cell="pull"
        aria-label="拆掉最後一段鐵軌，材料不退"
        className="pointer-events-auto grid size-[62%] touch-manipulation place-items-center rounded-full border-2 border-ink bg-card text-danger-ink transition-[opacity,transform] duration-enter outline-none focus-visible:ring-4 focus-visible:ring-ring active:scale-[0.97] disabled:opacity-0"
        onClick={() => onPull(cell)}
      >
        <X aria-hidden strokeWidth={3} className="size-[70%]" />
      </button>
    </div>
  );
}
