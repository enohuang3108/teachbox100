"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { revealStage } from "@/components/atoms/Wipe";
import { useInsets } from "@/lib/hooks/useInsets";
import { IslandFrame, type IslandProps } from "./IslandFrame";
import { createMonopolyIsland } from "./island";

/** 3D 島上的棋盤。center（玩家資訊與骰子）疊在棋盤中央的空地上 */
export function BoardIsland({ landing, onArrive, onFail, ...props }: IslandProps) {
  const { touring, players, walking } = props;
  const host = useRef<HTMLDivElement>(null);
  const middle = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof createMonopolyIsland> | null>(null);
  const [frame, insets] = useInsets();
  const latest = useRef({ insets, onArrive, onFail });
  latest.current = { insets, onArrive, onFail };
  const fit = useRef(() => {});

  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    // 畫布自己建：收掉 WebGL 的畫布不能再用，React 重掛時要一張新的
    const canvas = document.createElement("canvas");
    canvas.className = "block size-full";
    try {
      engine.current = createMonopolyIsland(canvas, {
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onLost: () => latest.current.onFail(),
        onArrive: (done) => latest.current.onArrive(done),
        onCenter: (box) => {
          for (const [name, value] of Object.entries(box)) middle.current?.style.setProperty(name, `${value}px`);
        },
      });
    } catch {
      latest.current.onFail();
      return;
    }
    element.append(canvas);
    revealStage(canvas);
    fit.current = () => engine.current?.resize(element.clientWidth, element.clientHeight, latest.current.insets);
    const observer = new ResizeObserver(() => fit.current());
    observer.observe(element);
    return () => {
      observer.disconnect();
      engine.current?.dispose();
      engine.current = null;
      canvas.remove();
    };
  }, []);

  useEffect(() => engine.current?.setPlayers(players, walking), [players, walking]);
  useEffect(() => fit.current(), [insets]);
  useEffect(() => engine.current?.tour(touring), [touring]);
  useEffect(() => {
    if (landing) engine.current?.land(landing.pos, landing.color);
  }, [landing]);

  return (
    <>
      <div ref={host} aria-hidden className="absolute inset-0" />
      <IslandFrame frame={frame} middle={middle} {...props} />
    </>
  );
}
