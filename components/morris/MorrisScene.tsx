"use client";

import { useEffect, useRef, type RefObject } from "react";
import { revealStage } from "@/components/atoms/Wipe";
import type { Insets } from "@/lib/hooks/useInsets";
import type { Cell, Side } from "@/lib/morris/game";
import { createMorrisEngine } from "./engine";

type Engine = ReturnType<typeof createMorrisEngine>;

export interface BoardView {
  board: Cell[];
  moving: Side | null;
  relocating: boolean;
  selectedFrom: number | null;
  winningLine: number[] | null;
}

/**
 * 3D 島只畫棋盤與棋；點格子靠 buttons 裡的九顆透明按鈕，引擎每幀把它們擺到格子上。
 * 畫面畫滿整塊，鏡頭照扣掉 insets 後的那塊框。
 */
export default function MorrisScene({
  view,
  board,
  insets,
  buttons,
  onFail,
}: {
  view: "tour" | "game";
  board: BoardView;
  insets: Insets;
  buttons: RefObject<(HTMLButtonElement | null)[]>;
  /** 沒有 WebGL，或顯示卡中途收走 */
  onFail: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const latest = useRef({ insets, onFail });
  latest.current = { insets, onFail };

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let instance: Engine;
    try {
      instance = createMorrisEngine(element, {
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onLost: () => latest.current.onFail(),
      });
    } catch {
      latest.current.onFail();
      return;
    }
    engine.current = instance;
    instance.setButtons(buttons.current);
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
  }, [buttons]);

  useEffect(() => {
    const element = canvas.current;
    if (element) engine.current?.resize(element.clientWidth, element.clientHeight, insets);
  }, [insets]);
  useEffect(() => engine.current?.setBoard(board), [board]);
  useEffect(() => engine.current?.show(view), [view]);

  return <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />;
}
