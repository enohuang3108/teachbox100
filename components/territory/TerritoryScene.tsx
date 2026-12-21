"use client";

import { useEffect, useRef } from "react";
import { revealStage } from "@/components/atoms/Wipe";
import type { Insets } from "@/lib/hooks/useInsets";
import type { Board, Side } from "@/lib/territory/rules";
import { createTerritoryEngine } from "./engine";

type Engine = ReturnType<typeof createTerritoryEngine>;

/**
 * 3D 島只畫棋盤：board 是每格是誰的，changed 是這一題換手的格子（照暈開先後）。
 * 畫面畫滿整塊，鏡頭照扣掉 insets 後的那塊框。
 */
export default function TerritoryScene({
  board,
  changed,
  view,
  insets,
  finale,
  onCast,
  onImpact,
  onFinale,
  onFail,
}: {
  board: Board;
  changed: number[];
  view: "tour" | "game";
  insets: Insets;
  /** 贏家，有值就演決勝：最後那塊土地從天上砸下來。演完停在最後的鏡頭，結果蓋在上面，重開才收掉 */
  finale: Side | null;
  /** 板子開始往下衝，之後 3.2 秒落地 */
  onCast: () => void;
  onImpact: () => void;
  /** 演完了 */
  onFinale: () => void;
  /** 沒有 WebGL，或顯示卡中途收走 */
  onFail: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const flash = useRef<HTMLDivElement>(null);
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
  /** 整個畫面閃一下 */
  const light = (color: string, strength: number, duration: number) =>
    flash.current?.animate([{ backgroundColor: color, opacity: strength }, { backgroundColor: color, opacity: 0 }], { duration, easing: "ease-out" });
  // 排在 setBoard 前面：這一手換手的土地留給演出換色
  useEffect(
    () =>
      engine.current?.finale(finale, {
        onCast: () => latest.current.onCast(),
        onGlint: () => light(finale === "left" ? "var(--brand-blue)" : "var(--brand-red)", 0.45, 600),
        onImpact: () => {
          light("var(--paper)", 0.5, 450);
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
      <div ref={flash} aria-hidden className="pointer-events-none absolute inset-0 opacity-0" />
    </>
  );
}
