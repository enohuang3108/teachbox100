"use client";

import { useEffect, useRef } from "react";
import { revealStage } from "@/lib/reveal-stage";
import type { Insets } from "@/lib/hooks/useInsets";
import type { Game } from "@/lib/rail-rush/game";
import { createRailEngine } from "./engine";
import { playRect, type Scene } from "./view";

/** 有人正在拆的障礙：畫一把工具在那裡敲。樹用斧頭、石頭用十字鎬；color 是工具頭的顏色，不給就照場景配色 */
export interface Work {
  id: number;
  color?: string;
}

export interface SceneProps {
  game: Game;
  stepMs: number;
  scene: Scene;
  work: Work[];
  /** 暫停中：火車與工具停在原地 */
  paused: boolean;
  /** 地圖按鈕格，3D 的棋盤要跟它重合 */
  play: React.RefObject<HTMLDivElement | null>;
  /** 按鈕格換了位置（平板拖著看地圖）：大小沒變時 ResizeObserver 不會通知，靠這個值變了重量 */
  at?: string;
  /** 設定頁的巡禮要避開的四邊 */
  insets: Insets;
}

export default function RailScene({
  game,
  stepMs,
  scene,
  work,
  paused,
  play,
  insets,
}: SceneProps) {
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
      const rect = playRect(play.current);
      if (rect) instance.resize(element.clientWidth, element.clientHeight, rect, inset.current);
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
    engine.current?.sync(game, { stepMs, fresh: drawn.current !== game.goal, scene, work, paused });
    drawn.current = game.goal;
  }, [game, stepMs, scene, work, paused]);

  return <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />;
}
