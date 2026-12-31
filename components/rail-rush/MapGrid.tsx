import { memo, useEffect, useRef, useState } from "react";
import { Trash2, X } from "lucide-react";
import { BRIDGE, COLS, MARGIN_X, MARGIN_Y, ROWS, boardOf, costOf, isWater, key, placeableCells, removable, shortOf, type Cell, type Game } from "@/lib/rail-rush/game";
import { cn } from "@/lib/utils";
import { MaterialIcon } from "./MaterialIcon";
import { BUBBLE } from "./ResourceHint";
import { THEMES } from "./themes";
import { cellRect, gridStyle, pointStyle } from "./view";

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
  const last = removable(game);
  return (
    <>
    <div role="group" aria-label="地圖" className={cn("absolute", !visible && "invisible")} style={gridStyle}>
      {CELLS.map((cell) => {
        const obstacle = obstacles.get(key(cell));
        const open = placeable.has(key(cell));
        if (!obstacle && !open) return null;
        const bridge = open && isWater(game, cell);
        const what = obstacle ? (obstacle.kind === "tree" ? "樹" : "石頭") : bridge ? "蓋橋" : "放鐵軌";
        const cost = costOf(game, cell), short = open && shortOf(game, cell) !== null;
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
            {open && (
              <span aria-hidden className="flex items-center text-[clamp(0.6rem,1.2cqw,1.2rem)]">
                {/* 缺的那一種淡掉 */}
                {(["wood", "stone"] as const).map(
                  (kind) =>
                    cost[kind] > 0 && (
                      <MaterialIcon key={kind} kind={kind} className={cn(bridge ? "size-[clamp(0.6rem,1.25cqw,1.25rem)]" : "size-[clamp(0.75rem,1.6cqw,1.6rem)]", game[kind] < cost[kind] && "opacity-35")} />
                    ),
                )}
                {bridge && `×${BRIDGE}`}
              </span>
            )}
            {/* 樹冠畫得比格子高，點樹冠也要算它；只蓋到上一格的下緣，不碰到它的中心 */}
            {obstacle?.kind === "tree" && <span aria-hidden className="absolute inset-x-[10%] bottom-full h-[40%]" />}
          </button>
        );
      })}
    </div>
      {last && visible && <Pull key={key(last)} cell={last} below={last.y <= boardOf(game.stage).top} onPull={onPull} />}
    </>
  );
});

/** 剛鋪好多久之後才點得到：連點兩下「＋」時，第二下不會跳出確認 */
const SAFE_MS = 700;
/** 確認開著多久沒按就取消 */
const ASK_MS = 4000;
/** 盡頭那段鐵軌點下去先變紅，再按垃圾桶才拆；平常鐵軌上什麼都不畫 */
function Pull({ cell, below, onPull }: { cell: Cell; below: boolean; onPull: (cell: Cell) => void }) {
  const [ready, setReady] = useState(false);
  const [asking, setAsking] = useState(false);
  const bubble = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), SAFE_MS);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (!asking) return;
    const close = () => setAsking(false);
    const id = setTimeout(close, ASK_MS);
    const outside = (e: PointerEvent) => !bubble.current?.contains(e.target as Node) && close();
    const escape = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      clearTimeout(id);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [asking]);
  const button = "grid size-[clamp(2.75rem,5cqw,5rem)] touch-manipulation place-items-center rounded-xl transition-transform duration-press outline-none focus-visible:ring-4 focus-visible:ring-ring active:scale-[0.97]";
  return (
    <>
      <div className="pointer-events-none absolute" style={gridStyle}>
        <button
          type="button"
          disabled={!ready}
          data-cell="pull"
          aria-label="拆掉最後一段鐵軌"
          aria-expanded={asking}
          className={cn(
            "pointer-events-auto absolute touch-manipulation rounded-lg outline-none focus-visible:ring-4 focus-visible:ring-ring",
            asking ? "border-[clamp(2px,0.3cqw,5px)] border-danger bg-danger/45" : "enabled:hover:bg-card/25",
          )}
          style={cellRect(cell)}
          onClick={() => setAsking(true)}
        />
      </div>
      {asking && (
        <div
          ref={bubble}
          data-pull-ask
          role="group"
          aria-label="要拆掉這段鐵軌嗎？材料不退"
          className={cn(BUBBLE, "flex gap-2 p-2", below && "translate-y-3 after:top-auto after:bottom-full after:mt-0 after:-mb-px after:[clip-path:path('M0,16H24L14.8,2.4Q12,-1.6,9.2,2.4Z')]")}
          style={pointStyle(cell, below ? -0.6 : 0.5)}
        >
          <button type="button" aria-label="拆掉" className={cn(button, "bg-danger text-paper")} onClick={() => { setAsking(false); onPull(cell); }}>
            <Trash2 aria-hidden className="size-1/2" />
          </button>
          <button type="button" aria-label="不拆" className={cn(button, "bg-secondary text-ink")} onClick={() => setAsking(false)}>
            <X aria-hidden strokeWidth={3} className="size-1/2" />
          </button>
        </div>
      )}
    </>
  );
}

/** 補給車四周黃格上的木頭和石頭；格子本身是 3D 畫的，車子才蓋得住。已經有「＋」的格子不重複畫。大螢幕只看時也要有 */
export function SupplyMarks({ game }: { game: Game }) {
  if (!game.supply || game.supplied) return null;
  const { x, y } = game.supply, taken = new Set([...game.path, ...placeableCells(game)].map(key));
  return (
    <div aria-hidden className="pointer-events-none absolute" style={gridStyle}>
      {[{ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }].filter((c) => !taken.has(key(c))).map((c) => (
        // 後面那格下半被車子擋住，圖示往上放
        <span key={key(c)} className={cn("absolute flex justify-center", c.y < y ? "items-start pt-[0.8cqw]" : "items-center")} style={cellRect(c)}>
          {(["wood", "stone"] as const).map((kind) => <MaterialIcon key={kind} kind={kind} className="size-[1.7cqw]" />)}
        </span>
      ))}
    </div>
  );
}
