"use client";

import { useEffect, useRef } from "react";
import { revealStage } from "@/components/atoms/StageIsland";
import type { Insets } from "@/lib/hooks/useInsets";
import type { Game } from "@/lib/rail-rush/game";
import { createRailEngine } from "./engine";
import type { Scene } from "./view";

export default function RailScene({
  game,
  stepMs,
  scene,
  play,
  insets,
}: {
  game: Game;
  stepMs: number;
  scene: Scene;
  /** 地圖按鈕格，3D 的棋盤要跟它重合 */
  play: React.RefObject<HTMLDivElement | null>;
  /** 設定頁的巡禮要避開的四邊 */
  insets: Insets;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof createRailEngine> | null>(null);
  const drawn = useRef<Game["goal"] | null>(null);
  const inset = useRef(insets);
  inset.current = insets;
  const refit = useRef(() => {});

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let instance: ReturnType<typeof createRailEngine>;
    try {
      instance = createRailEngine(element, {
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      });
    } catch {
      // 沒有 WebGL 時不畫場景；格子按鈕與勝負照常運作
      revealStage(element);
      return;
    }
    engine.current = instance;
    drawn.current = null;
    const fit = () => {
      const map = play.current;
      const area = map?.offsetParent as HTMLElement | null | undefined;
      if (!map || !area) return; // 手機的設定頁整塊藏著，按開始露出來時會再量一次
      // offset 系列不受全螢幕縮放影響
      instance.resize(element.clientWidth, element.clientHeight, {
        left: map.offsetLeft + area.offsetLeft,
        top: map.offsetTop + area.offsetTop,
        width: map.offsetWidth,
      }, inset.current);
    };
    refit.current = fit;
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    revealStage(element);
    if (play.current) observer.observe(play.current);
    return () => {
      observer.disconnect();
      instance.dispose();
      engine.current = null;
    };
  }, [play]);

  useEffect(() => refit.current(), [insets]);

  useEffect(() => {
    // 同一張地圖的 goal 一直是同一個物件；從設定頁按開始沿用原本的地圖，不重蓋
    engine.current?.sync(game, { stepMs, fresh: drawn.current !== game.goal, scene });
    drawn.current = game.goal;
  }, [game, stepMs, scene]);

  return <canvas ref={canvas} aria-hidden className="absolute inset-0 stage-canvas size-full" />;
}
