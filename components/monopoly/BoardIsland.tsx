"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { revealStage } from "@/components/atoms/Wipe";
import { useInsets } from "@/lib/hooks/useInsets";
import { BOARD } from "@/lib/monopoly/board";
import type { Player } from "@/lib/monopoly/types";
import { cn } from "@/lib/utils";
import { FitBox } from "./Board";
import { createMonopolyIsland } from "./island";

/** 3D 島上的棋盤。center（玩家資訊與骰子）疊在棋盤中央的空地上 */
export function BoardIsland({
  touring,
  players,
  currentIndex,
  walking,
  landing,
  center,
  arrived,
  onArrive,
  onFail,
}: {
  touring: boolean;
  players: Player[];
  currentIndex: number;
  walking: { playerId: string; pos: number } | null;
  landing: { pos: number; color: string } | null;
  center: ReactNode;
  arrived: boolean;
  /** 鏡頭停在正上方了沒 */
  onArrive: (arrived: boolean) => void;
  /** 沒有 WebGL，或顯示卡中途收走 */
  onFail: () => void;
}) {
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
      {/* 鏡頭要框的範圍：設定時扣掉頂列、設定卡與左下標題，開始後扣掉圓鈕（手機在上面，桌機在兩側，上面多讓一點給左上的倒數，才不壓到起點那格） */}
      <div
        ref={frame}
        aria-hidden
        className={cn(
          "pointer-events-none absolute",
          touring
            ? "inset-0 top-20 right-[calc(var(--setup-w)+0.75rem)] bottom-44"
            : "inset-x-1 top-26 bottom-1 md:inset-x-16 md:top-8 md:bottom-2 md:portrait:top-12",
        )}
      />
      <div ref={middle} inert={!arrived} className={cn("absolute transition-opacity duration-300", !arrived && "opacity-0")}>
        <FitBox>{center}</FitBox>
      </div>
      {/* 棋盤是畫出來的，棋子在哪、地是誰的另外寫成文字 */}
      <div className="sr-only">
        <p>目前玩家：{players[currentIndex]?.name}</p>
        <ul aria-label="玩家位置">
          {players.map((p) => (
            <li key={p.id}>
              {p.name}在{BOARD[walking?.playerId === p.id ? walking.pos : p.position].name}
              {p.ownedTiles.length > 0 && `，擁有${p.ownedTiles.map((i) => BOARD[i].name).join("、")}`}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
