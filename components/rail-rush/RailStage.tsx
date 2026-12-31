"use client";

import { useRef, type ComponentType } from "react";
import { Button } from "@/components/atoms/shadcn/button";
import { QuestResult } from "@/components/organisms/QuestResult";
import type { Cell } from "@/lib/rail-rush/game";
import { useInsets } from "@/lib/hooks/useInsets";
import { REPLAY_BTN } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { MapGrid, SupplyMarks } from "./MapGrid";
import { ResourceHint } from "./ResourceHint";
import { CHIP, Materials, SpokenStatus } from "./StageStatus";
import { mapStyle } from "./view";
import type { SceneProps } from "./RailScene";
import type { RailGame } from "./useRailGame";

const BAR = "pointer-events-none absolute inset-x-0 z-10 bg-ink transition-transform duration-slow ease-in-out motion-reduce:hidden";

export function RailStage({
  Scene,
  rail,
  started,
  work,
  paused,
  watch = false,
  alone = false,
  onTap,
  onPull,
  sound,
  onSettings,
  quiz,
}: {
  /** 3D 場景：自己的引擎（components/rail-rush-lite/）或開發用的 three.js 版（RailScene） */
  Scene: ComponentType<SceneProps>;
  rail: RailGame;
  /** 還在設定頁時只有場景與運鏡 */
  started: boolean;
  work: SceneProps["work"];
  paused: boolean;
  /** 多人連線：大螢幕只看，有材料數量，沒有格子與題目 */
  watch?: boolean;
  /** 多人連線：一個學生都沒連著 */
  alone?: boolean;
  onTap: (cell: Cell) => void;
  onPull: (cell: Cell) => void;
  sound: boolean;
  onSettings: () => void;
  /** 點了樹或石頭跳出來的題目 */
  quiz: React.ReactNode;
}) {
  const { game, round, scene, ended, countdown, hold } = rail;
  /** 運鏡中：收起標籤與格子，上下加電影黑邊 */
  const filming = scene !== "play";
  const playing = !filming && countdown === 0;
  const map = useRef<HTMLDivElement>(null);
  const [frame, insets] = useInsets();

  return (
    // 場景鋪滿整個螢幕，遊玩鈕浮在場景上；手機的設定頁先藏起場景
    <div
      data-rail-board
      className={cn(
        "relative h-svh overflow-clip [#game-stage:fullscreen_&]:h-dvh",
        !started && "max-md:hidden",
      )}
    >
      <Scene game={game} stepMs={rail.pace} scene={scene} work={work} paused={paused} play={map} insets={insets} />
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
        <Materials game={game} />
        <SpokenStatus game={game} countdown={countdown} hold={hold} />
        {watch && alone && <p className={CHIP}>沒有學生連線，火車先停著等</p>}
      </div>

      {/* 上方讓給狀態標籤；地圖在剩下的空間裡維持比例，場地中央對準正中央 */}
      <div className="@container-size absolute inset-x-0 top-[calc(env(safe-area-inset-top)+8.5rem)] bottom-0 md:inset-x-16 md:top-[calc(env(safe-area-inset-top)+4rem)]">
        <div
          ref={map}
          className="@container absolute"
          style={mapStyle(game.stage)}
        >
          {/* 鏡頭還在搖的時候格子對不上，倒數完才出現 */}
          {playing && <SupplyMarks game={game} />}
          {!watch && <MapGrid game={game} visible={playing} onTap={onTap} onPull={onPull} />}
          {!watch && <ResourceHint game={game} active={playing && !paused} busy={!!quiz} />}
        </div>
      </div>

      {quiz}

      <div className="@container pointer-events-none absolute inset-0 z-10">
        {started && scene === "ready" && (
          // 放在下面的黑邊裡，像字幕一樣不擋火車與車站
          <div className="pointer-events-auto absolute inset-x-0 bottom-0 flex min-h-[18%] flex-wrap items-center justify-center gap-x-[3cqw] gap-y-2 bg-ink px-4 py-3 text-center">
            <p className="font-display text-[clamp(1.1rem,2.2cqw,2.25rem)] font-extrabold text-paper">
              {game.midway ? "鐵軌先經過黃色車站，再鋪到紅色車站" : "清掉樹和石頭，把鐵軌鋪到紅色車站"}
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
              unit="rail-rush"
              result={game.status === "won" ? "win" : "lose"}
              nameOf={() => ""}
              sound={sound}
              onRestart={rail.again}
              onSettings={onSettings}
            />
          </div>
        )}
      </div>
    </div>
  );
}
