"use client";

import { useEffect, useRef } from "react";
import type { Game } from "@/lib/rail-rush/game";
import { createRailEngine } from "./engine";
import type { Scene } from "./view";

export default function RailScene({
  game,
  round,
  stepMs,
  scene,
  play,
}: {
  game: Game;
  round: number;
  stepMs: number;
  scene: Scene;
  /** 地圖按鈕格，3D 的棋盤要跟它重合 */
  play: React.RefObject<HTMLDivElement | null>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof createRailEngine> | null>(null);
  const drawn = useRef<number | null>(null);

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
      return;
    }
    engine.current = instance;
    drawn.current = null;
    const fit = () => {
      const map = play.current;
      if (!map) return;
      // offset 系列不受全螢幕縮放影響
      instance.resize(element.clientWidth, element.clientHeight, {
        left: map.offsetLeft + (map.offsetParent as HTMLElement).offsetLeft,
        top: map.offsetTop + (map.offsetParent as HTMLElement).offsetTop,
        width: map.offsetWidth,
      });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    if (play.current) observer.observe(play.current);
    return () => {
      observer.disconnect();
      instance.dispose();
      engine.current = null;
    };
  }, [play]);

  useEffect(() => {
    engine.current?.sync(game, { stepMs, fresh: drawn.current !== round, scene });
    drawn.current = round;
  }, [game, round, stepMs, scene]);

  return <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />;
}
