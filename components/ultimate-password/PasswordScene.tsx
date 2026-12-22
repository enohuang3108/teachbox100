"use client";

import { useEffect, useRef } from "react";
import { revealStage } from "@/lib/reveal-stage";
import { cn } from "@/lib/utils";
import type { SceneProps } from "./PasswordStage";

type Engine = ReturnType<typeof import("./engine").createPasswordEngine>;
const loadEngine = () => import("./engine");

/** three.js 版的石台。畫面畫滿整塊，鏡頭照扣掉 insets 後的那塊框 */
export default function PasswordScene({ view, board, insets, buttons, flat, onFail }: SceneProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const latest = useRef({ insets, board, view, onFail });
  latest.current = { insets, board, view, onFail };

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let alive = true, observer: ResizeObserver | undefined;
    const fail = () => { if (alive) latest.current.onFail(); revealStage(element); };
    loadEngine().then(({ createPasswordEngine }) => {
      if (!alive) return;
      const instance = createPasswordEngine(element, {
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onLost: fail,
      });
      engine.current = instance;
      instance.setButtons(buttons);
      instance.setBoard(latest.current.board);
      instance.show(latest.current.view);
      const fit = () => instance.resize(element.clientWidth, element.clientHeight, latest.current.insets);
      fit();
      observer = new ResizeObserver(fit);
      observer.observe(element);
      revealStage(element);
    }).catch(fail);
    return () => {
      alive = false;
      observer?.disconnect();
      engine.current?.dispose();
      engine.current = null;
    };
  }, [buttons]);

  useEffect(() => {
    const element = canvas.current;
    if (element) engine.current?.resize(element.clientWidth, element.clientHeight, insets);
  }, [insets]);
  useEffect(() => engine.current?.setBoard(board), [board]);
  useEffect(() => engine.current?.show(view), [view]);

  return <canvas ref={canvas} aria-hidden className={cn("absolute inset-0 size-full", flat && "hidden")} />;
}
