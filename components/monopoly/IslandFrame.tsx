"use client";

import type { ReactNode, Ref } from "react";
import { BOARD } from "@/lib/monopoly/board";
import type { Player } from "@/lib/monopoly/types";
import { cn } from "@/lib/utils";
import { FitBox } from "./Board";

export interface IslandProps {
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
}

/** 疊在 3D 棋盤上的 DOM：鏡頭要框的範圍、中央的玩家資訊與骰子、給螢幕報讀的棋子位置。three.js 版與自己的引擎共用；引擎把中央空地的位置寫進 middle 的 style */
export function IslandFrame({
  frame,
  middle,
  touring,
  players,
  currentIndex,
  walking,
  center,
  arrived,
}: Omit<IslandProps, "landing" | "onArrive" | "onFail"> & { frame: Ref<HTMLDivElement>; middle: Ref<HTMLDivElement> }) {
  return (
    <>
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
