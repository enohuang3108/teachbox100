"use client";

import dynamic from "next/dynamic";
import { useRef, type ComponentType } from "react";
import { Axe } from "lucide-react";
import { Button } from "@/components/atoms/shadcn/button";
import { QuestResult } from "@/components/organisms/QuestResult";
import { COLS, MARGIN_X, MARGIN_Y, ROWS, STEP_MS, key, obstacleAt, placeableCells, type Cell } from "@/lib/rail-rush/game";
import { useInsets } from "@/lib/hooks/useInsets";
import { REPLAY_BTN } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { VIEW_ASPECT, cellRect, gridStyle } from "./view";
import type { SceneProps } from "./RailScene";
import type { RailGame } from "./useRailGame";

// three.js 只在瀏覽器跑；不能進 SSR，否則 build 會在別的頁面噴錯
const loadScene = () => import("./RailScene");
// 頁面的 JS 一跑就開始抓 3D，不等 hydrate 完才排隊；白板網路上差約半秒。
// 只在自己這頁：別頁預抓這一頁時，這個模組也會被執行
if (typeof window !== "undefined" && location.pathname === "/rail-rush") void loadScene();
const RailScene = dynamic(loadScene, { ssr: false });

const WIDE = COLS + 2 * MARGIN_X;
const CELLS: Cell[] = Array.from({ length: WIDE * (ROWS + 2 * MARGIN_Y) }, (_, i) => ({
  x: (i % WIDE) - MARGIN_X,
  y: Math.floor(i / WIDE) - MARGIN_Y,
}));
const BAR = "pointer-events-none absolute inset-x-0 z-10 bg-ink transition-transform duration-slow ease-in-out motion-reduce:hidden";
const CHIP = "rounded-full border-2 border-ink bg-card px-4 py-1 font-display text-body-lg font-extrabold text-ink";

export function RailStage({
  Scene = RailScene,
  rail,
  started,
  onTap,
  sound,
  onSettings,
  quiz,
}: {
  /** 3D 場景：預設是 three.js 版；自己引擎的頁面傳它的替身（components/rail-rush-lite） */
  Scene?: ComponentType<SceneProps>;
  rail: RailGame;
  /** 還在設定頁時只有場景與運鏡 */
  started: boolean;
  onTap: (cell: Cell) => void;
  sound: boolean;
  onSettings: () => void;
  /** 點了樹或石頭跳出來的題目 */
  quiz: React.ReactNode;
}) {
  const { game, round, scene, ended, countdown, hold } = rail;
  /** 運鏡中：收起標籤與格子，上下加電影黑邊 */
  const filming = scene !== "play";
  const map = useRef<HTMLDivElement>(null);
  const [frame, insets] = useInsets();
  const placeable = new Set(placeableCells(game).map(key));
  const noWood = game.level === "hard" && game.wood === 0;
  const left = game.goal.x - game.path[game.path.length - 1].x + Math.abs(game.goal.y - game.path[game.path.length - 1].y);

  return (
    // 場景鋪滿整個螢幕，遊玩鈕浮在場景上；手機的設定頁先藏起場景
    <div
      data-rail-board
      className={cn(
        "relative h-svh overflow-clip [#game-stage:fullscreen_&]:h-dvh",
        !started && "max-md:hidden",
      )}
    >
      <Scene game={game} stepMs={STEP_MS} scene={scene} play={map} insets={insets} />
      {/* 設定頁的鏡頭照這一塊取景：扣掉頂列、設定卡與標題 */}
      <div
        ref={frame}
        aria-hidden
        className={cn("pointer-events-none absolute inset-0", !started && "md:top-20 md:right-[calc(var(--setup-w)+0.75rem)] md:bottom-44")}
      />
      <div aria-hidden className={cn(BAR, "top-0 h-[10%] origin-top", (!filming || ended || !started) && "scale-y-0")} />
      <div aria-hidden className={cn(BAR, "bottom-0 h-[10%] origin-bottom", (!filming || ended || !started) && "scale-y-0")} />
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+4rem)] z-10 flex flex-wrap items-center justify-center gap-2 px-2 transition-opacity duration-enter md:inset-x-16 md:top-[calc(env(safe-area-inset-top)+0.75rem)]",
          filming && "invisible opacity-0",
        )}
      >
        {game.level === "hard" && (
          <p className={cn(CHIP, noWood && "bg-warning-soft text-warning-ink")}>木材 × {game.wood}</p>
        )}
        <p className={CHIP}>{game.connected ? "軌道接好了！" : `距離車站 ${left - 1} 格`}</p>
        {countdown === 0 && hold > 0 && game.status === "playing" && <p className={CHIP}>火車 {hold} 秒後出發</p>}
        {noWood && game.status === "playing" && !game.connected && (
          <p className={cn(CHIP, "inline-flex items-center gap-1")}>
            <Axe aria-hidden className="size-5" />
            先砍樹
          </p>
        )}
      </div>

      {/* 上方讓給狀態標籤；地圖在剩下的空間裡維持比例置中 */}
      <div className="@container-size absolute inset-x-0 top-[calc(env(safe-area-inset-top)+8.5rem)] bottom-0 grid place-items-center md:inset-x-16 md:top-[calc(env(safe-area-inset-top)+4rem)]" inert={!!quiz}>
        <div
          ref={map}
          className="@container relative"
          style={{ aspectRatio: VIEW_ASPECT, width: `min(100cqw, 100cqh * ${VIEW_ASPECT})` }}
        >
          {/* 鏡頭還在搖的時候格子對不上，倒數完才出現 */}
          <div role="group" aria-label="地圖" className={cn("absolute", (filming || countdown > 0) && "invisible")} style={gridStyle}>
            {CELLS.map((cell) => {
              const obstacle = obstacleAt(game, cell);
              const open = placeable.has(key(cell));
              if (!obstacle && !open) return null;
              const what = obstacle ? (obstacle.kind === "tree" ? "樹" : "石頭") : "放鐵軌";
              return (
                <button
                  key={key(cell)}
                  type="button"
                  aria-label={`第 ${cell.y + MARGIN_Y + 1} 列第 ${cell.x + MARGIN_X + 1} 欄 ${what}`}
                  data-cell={obstacle?.kind ?? "open"}
                  className={cn(
                    "absolute touch-manipulation rounded-lg outline-none focus-visible:ring-4 focus-visible:ring-ring",
                    open
                      ? cn(
                          "z-10 grid place-items-center border-[clamp(2px,0.3cqw,5px)] font-display text-[clamp(1rem,2.6cqw,2.5rem)] leading-none font-extrabold",
                          noWood ? "border-stone text-stone" : "border-card text-card",
                        )
                      : "hover:bg-card/25 active:bg-card/40",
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
        </div>
      </div>

      {quiz}

      <div className="@container pointer-events-none absolute inset-0 z-10">
        {started && scene === "ready" && (
          // 放在下面的黑邊裡，像字幕一樣不擋火車與車站
          <div className="pointer-events-auto absolute inset-x-0 bottom-0 flex min-h-[18%] flex-wrap items-center justify-center gap-x-[3cqw] gap-y-2 bg-ink px-4 py-3 text-center">
            <p className="font-display text-[clamp(1.1rem,2.2cqw,2.25rem)] font-extrabold text-paper">
              清掉樹和石頭，把鐵軌鋪到紅色車站
            </p>
            <Button size="lg" className={cn(REPLAY_BTN, "min-h-11 min-w-20")} onClick={rail.begin}>
              開始
            </Button>
          </div>
        )}

        {scene === "play" && countdown > 0 && game.status === "playing" && (
          <div className="absolute inset-0 grid place-items-center">
            <p
              key={countdown}
              aria-live="assertive"
              className="territory-count rounded-3xl bg-paper/80 px-[3cqw] font-display text-[clamp(4rem,11cqw,11rem)] leading-none font-extrabold text-ink"
            >
              {countdown}
            </p>
          </div>
        )}

        {ended && (
          <div className="pointer-events-auto absolute inset-0">
            <QuestResult
              key={round}
              result={game.status === "won" ? "win" : "lose"}
              nameOf={() => ""}
              sound={sound}
              onRestart={() => rail.restart()}
              onSettings={onSettings}
            />
          </div>
        )}
      </div>
    </div>
  );
}
