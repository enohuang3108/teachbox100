"use client";

import { useEffect, useRef } from "react";
import { revealStage } from "@/components/atoms/Wipe";
import { createTerritoryEngine } from "./engine";
import type { SceneProps } from "./TerritoryStage";
import { useImpactFlash } from "./useImpactFlash";

type Engine = ReturnType<typeof createTerritoryEngine>;

/**
 * 3D 島只畫棋盤：board 是每格是誰的，changed 是這一題換手的格子（照暈開先後）。
 * 畫面畫滿整塊，鏡頭照扣掉 insets 後的那塊框。
 */
export default function TerritoryScene({ board, changed, view, insets, finale, onCast, onImpact, onFinale, onFail }: SceneProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const flash = useImpactFlash();
  const latest = useRef({ insets, onCast, onImpact, onFinale, onFail });
  latest.current = { insets, onCast, onImpact, onFinale, onFail };

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let instance: Engine;
    try {
      instance = createTerritoryEngine(element, {
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onLost: () => latest.current.onFail(),
      });
    } catch {
      latest.current.onFail();
      return;
    }
    engine.current = instance;
    const fit = () => instance.resize(element.clientWidth, element.clientHeight, latest.current.insets);
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    revealStage(element);
    return () => {
      observer.disconnect();
      instance.dispose();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    const element = canvas.current;
    if (element) engine.current?.resize(element.clientWidth, element.clientHeight, insets);
  }, [insets]);
  // 排在 setBoard 前面：這一手換手的土地留給演出換色
  useEffect(
    () =>
      engine.current?.finale(finale, {
        onCast: () => latest.current.onCast(),
        onGlint: () => flash.glint(finale),
        onImpact: () => {
          flash.impact();
          latest.current.onImpact();
        },
        onDone: () => latest.current.onFinale(),
      }),
    [finale],
  );
  const { cols, rows, cells } = board;
  useEffect(
    () => engine.current?.setBoard({ cols, rows, cells, changed }),
    [cols, rows, cells, changed],
  );
  useEffect(() => engine.current?.show(view), [view]);

  return (
    <>
      <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
      {flash.layer}
    </>
  );
}
