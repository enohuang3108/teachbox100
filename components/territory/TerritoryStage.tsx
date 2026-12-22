"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState, type ComponentType, type CSSProperties } from "react";
import { useSound } from "@/lib/hooks/useSound";
import { useInsets, useLaneInset, type Insets } from "@/lib/hooks/useInsets";
import type { Question } from "@/lib/questions/types";
import type { Difficulty } from "@/lib/questions/types";
import {
  boardAspect,
  boardCells,
  cellValue,
  countOf,
  gridFor,
  newBoard,
  optionsOf,
  playableOf,
  type Board,
  type BoardSize,
  type Owner,
  type Side,
} from "@/lib/territory/rules";
import { cn } from "@/lib/utils";
import { useOptionReading } from "@/lib/questions/speech";
import { SIDE_BORDER, SIDE_COLOR, TeamQuestion, TeamQuestionCard, TeamReady } from "@/components/organisms/TeamQuestionCard";
import type { TerritoryGame } from "./useTerritoryGame";
import { VictoryOverlay } from "./VictoryOverlay";

// three.js 只在瀏覽器跑；不能進 SSR，否則 build 會在別的頁面噴錯
const loadScene = () => import("./TerritoryScene");
// 頁面的 JS 一跑就開始抓 3D，不等 hydrate 完才排隊；白板網路上差約半秒。
// 只在自己這頁（自己引擎的 /quiz/territory-lite 不載 three.js）：別頁預抓這一頁時，這個模組也會被執行
if (typeof window !== "undefined" && location.pathname === "/quiz/territory") void loadScene();
const TerritoryScene = dynamic(loadScene, { ssr: false });

/** 3D 場景元件：three.js 版（TerritoryScene）與自己的引擎（components/territory-lite/）同一組 props */
export interface SceneProps {
  /** 每格是誰的 */
  board: Board;
  /** 目前設定要幾格（還沒排成幾乘幾） */
  planned: number;
  /** 這一題換手的格子（照暈開先後） */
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
  /** 畫不出 3D（沒有 WebGL、OffscreenCanvas），或顯示卡中途收走 */
  onFail: () => void;
}

const NONE: number[] = [];

const OWNER_BG: Record<"left" | "right" | "none", string> = {
  left: "bg-brand-blue",
  right: "bg-brand-red",
  none: "bg-sand",
};
/** 暈開時一格接一格換色的間隔；換色本身是 --territory-fill */
const STAGGER_MS = 90;

export function TerritoryStage({
  Scene = TerritoryScene,
  game,
  started,
  preview,
  names,
  sound,
}: {
  /** 自己引擎的版本從路由傳進來；預設是 three.js 版 */
  Scene?: ComponentType<SceneProps>;
  game: TerritoryGame;
  /** 按過開始；之前是設定頁：島在左邊轉，題目與按鈕還沒出來 */
  started: boolean;
  /** 設定卡上現在選的題庫與場地，巡禮時的棋盤照這個排 */
  preview: { bank: Question[]; cap: Difficulty; size: BoardSize };
  names: [string, string];
  sound: boolean;
}) {
  const { question, over, winner } = game;
  // 還沒開始時照設定卡排一個空棋盤，跟開局同一個算法，看到的就是開打後的格數
  const cellsPlanned = useMemo(() => boardCells(preview.size, playableOf(preview.bank, preview.cap).length), [preview.bank, preview.cap, preview.size]);
  const planned = useMemo(() => {
    const { cols, rows } = gridFor(cellsPlanned, boardAspect());
    return newBoard(cols, rows);
  }, [cellsPlanned]);
  const board = started ? game.board : planned;
  // 沒有 WebGL 或顯示卡中途收走：換回平面棋盤，題目與結果照常
  const [flat, setFlat] = useState(false);
  const { deciding, conclude } = game;
  const { playPowerCast, playPowerBoom, stopPowerCast } = useSound();
  // 演到一半重開或離開，下墜的聲音跟著停
  useEffect(() => (deciding ? stopPowerCast : undefined), [deciding, stopPowerCast]);
  useEffect(() => {
    if (!deciding) return;
    // 平面棋盤與減少動態效果沒有這段演出，停一下就出結果
    if (!flat && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setTimeout(conclude, 900);
    return () => clearTimeout(id);
  }, [deciding, flat, conclude]);
  const [frame, insets] = useInsets();
  const [lanes, laneInset] = useLaneInset();
  const nameOf = (side: Side) => names[side === "left" ? 0 : 1] || (side === "left" ? "藍隊" : "紅隊");
  // 兩隊共用一個喇叭狀態：按另一隊的喇叭也會先停掉正在唸的
  const speak = useOptionReading(game.canAnswer && !over ? question : null, sound);

  return (
    <div
      data-territory-board
      // 場景鋪滿整個視窗，圓鈕浮在上面；手機的設定頁只有設定卡，場景先藏著準備
      className={cn(
        "@container relative flex min-h-svh w-full flex-col overflow-hidden md:h-svh md:min-h-[32rem]",
        flat && "bg-paper",
        !started && "max-md:hidden",
      )}
    >
      <section aria-label="棋盤" className="relative min-h-72 flex-1 md:absolute md:inset-0">
        {flat ? (
          <span hidden data-drawn="" />
        ) : (
          <Scene
            board={board}
            planned={cellsPlanned}
            changed={started ? game.changed : NONE}
            view={started ? "game" : "tour"}
            insets={insets}
            finale={winner}
            onCast={() => sound && playPowerCast("meteor")}
            onImpact={() => sound && playPowerBoom()}
            onFinale={game.conclude}
            onFail={() => setFlat(true)}
          />
        )}
        {/* 鏡頭照這一塊框棋盤：扣掉兩側圓鈕與題目框；設定頁改扣頂列、設定卡與標題 */}
        <div
          ref={frame}
          className={cn(
            "pointer-events-none absolute grid place-items-center",
            started
              ? "inset-x-1 top-16 bottom-0 md:inset-x-16 md:top-3"
              : "inset-0 md:top-20 md:right-[calc(var(--setup-w)+0.75rem)] md:bottom-44",
          )}
          style={started && laneInset ? { bottom: laneInset } : undefined}
        >
          {flat && (
            // 只給眼睛看；讀螢幕器從兩隊標籤讀格數
            <div
              aria-hidden
              data-territory-cells
              className="absolute inset-0 grid gap-[0.4cqw]"
              style={{
                gridTemplateColumns: `repeat(${board.cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${board.rows}, minmax(0, 1fr))`,
              }}
            >
              {board.cells.map((owner, i) => (
                <Cell key={i} owner={owner} order={game.changed.indexOf(i)} />
              ))}
            </div>
          )}
          {started &&
            !over &&
            !deciding &&
            (game.countdown !== null && question ? (
              <p
                key={game.countdown}
                aria-live="assertive"
                className="territory-count bg-paper/80 font-display text-ink relative rounded-3xl px-[3cqw] text-[clamp(4rem,11cqw,11rem)] leading-none font-extrabold tabular-nums"
              >
                {game.countdown}
              </p>
            ) : !(game.ready.left && game.ready.right) ? (
              <p className="animate-in fade-in-0 fill-mode-both bg-paper/80 font-display text-ink relative rounded-3xl px-[3cqw] py-[1cqw] text-[clamp(2.5rem,7cqw,7rem)] leading-none font-extrabold delay-300 duration-300">
                READY?
              </p>
            ) : null)}
        </div>
      </section>

      <div
        ref={lanes}
        inert={!started || over || deciding}
        className={cn(
          "relative grid gap-3 p-3 transition-[translate,opacity,visibility] delay-150 duration-(--duration-slow) ease-out md:absolute md:inset-x-0 md:bottom-0 md:h-[clamp(17rem,25cqw,44%)] md:grid-cols-2 md:gap-[1.4cqw] md:p-[1.4cqw]",
          (!started || over || deciding) && "invisible translate-y-1/3 opacity-0 motion-reduce:translate-y-0",
          // 手機的題目框排在場景下面，演出時收掉，畫面才鋪得滿
          (over || deciding) && "max-md:hidden",
        )}
      >
        <TeamLane side="left" game={game} nameOf={nameOf} speak={speak} />
        <TeamLane side="right" game={game} nameOf={nameOf} speak={speak} />
      </div>

      {/* 決勝時上下壓黑邊，跟一般作答的畫面分開 */}
      {["top-0 origin-top", "bottom-0 origin-bottom"].map((edge) => (
        <div
          key={edge}
          aria-hidden
          className={cn("bg-ink absolute inset-x-0 h-[7svh] transition-transform duration-(--duration-slow) ease-out", edge, !(deciding && !flat) && "scale-y-0")}
        />
      ))}

      {over && (
        <VictoryOverlay
          winner={winner}
          winnerName={winner ? nameOf(winner) : ""}
          detail={
            // 吃光時棋盤已經說明一切；題目出完或提早結算才需要講是比格數分的勝負
            winner && countOf(board, winner === "left" ? "right" : "left") === 0
              ? null
              : `${nameOf("left")} ${countOf(board, "left")} 格，${nameOf("right")} ${countOf(board, "right")} 格`
          }
          sound={sound}
          onRestart={game.restart}
        />
      )}
    </div>
  );
}

const other = (side: Side): Side => (side === "left" ? "right" : "left");

/** 一隊的題目框。兩隊看同一題，先放開選項的那隊算搶到；答錯就出局，換對方接手 */
function TeamLane({
  side,
  game,
  nameOf,
  speak,
}: {
  side: Side;
  game: TerritoryGame;
  nameOf: (side: Side) => string;
  speak: ((text: string) => void) | null;
}) {
  const { question, flash, missed } = game;
  const team = side === "left" ? "blue" : "red";
  const name = nameOf(side);
  const mine = missed[side];
  const taken = flash?.correct ? flash : null;
  const won = taken?.side === side;
  const value = question ? cellValue(question) : 0;
  const pill = cn(
    "bg-card rounded-full border-[clamp(2px,0.3cqw,5px)] px-[0.9cqw] py-[0.25cqw] text-[clamp(0.85rem,1.3cqw,1.5rem)] font-bold tabular-nums max-md:px-2.5",
    SIDE_BORDER[team],
    SIDE_COLOR[team],
  );

  return (
    <TeamQuestionCard
      side={team}
      name={name}
      data-territory-lane={side}
      className="shadow-[0_0.6cqw_1.6cqw_rgb(0_0_0/0.22)]"
      // 棋盤對讀螢幕器是隱藏的，格數在這裡講
      badge={<span className="sr-only">目前 {countOf(game.board, side)} 格</span>}
      aside={question && <span className={cn(pill, "px-[2.2cqw] max-md:px-5")}>{value} 分題</span>}
    >
      {question ? (
        <TeamQuestion
          side={team}
          name={name}
          // 對方還能接手時不給正解與解析，先講出來對方就白撿
          question={{
            ...question,
            answer: flash?.answer ?? undefined,
            explanation: flash?.answer && mine !== undefined ? question.explanation : undefined,
          }}
          options={optionsOf(question)}
          hideOptions={!game.canAnswer}
          disabled={!game.canAnswer || game.settling || mine !== undefined}
          feedback={
            won ? { correct: true, choice: taken.choice } : mine !== undefined ? { correct: false, choice: mine } : taken ? { correct: false, choice: null } : null
          }
          message={
            won
              ? `答對了，占下 ${value} 格！`
              : mine === undefined
                ? `${nameOf(other(side))}先答對了`
                : game.settling
                  ? "答錯了"
                  : `答錯了，換${nameOf(other(side))}答`
          }
          speak={speak}
          onAnswer={(option) => game.answer(side, option)}
        />
      ) : (
        <TeamReady name={name} ready={game.ready[side]} onReady={() => game.markReady(side)} />
      )}
    </TeamQuestionCard>
  );
}

/**
 * 一格。換手時只換底色：同一個 transition 被下一題打斷也會從目前的顏色接著走，
 * 暈開的先後靠 transition-delay 排，不用 keyframes。
 * 顏色變化能幫人看懂局面，所以降低動態效果時照樣保留。
 */
function Cell({ owner, order }: { owner: Owner; order: number }) {
  const fill: CSSProperties = {
    transitionDuration: "var(--territory-fill)",
    transitionDelay: order >= 0 ? `${order * STAGGER_MS}ms` : "0ms",
  };
  return (
    <div
      className={cn(
        "rounded-[clamp(4px,1cqw,16px)] transition-[background-color] ease-[ease]",
        OWNER_BG[owner ?? "none"],
      )}
      style={fill}
    />
  );
}
