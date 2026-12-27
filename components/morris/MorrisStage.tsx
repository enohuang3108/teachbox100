"use client";

import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode, type Ref, type RefObject } from "react";
import { ReleaseButton } from "@/components/atoms/ReleaseButton";
import { Button } from "@/components/atoms/shadcn/button";
import {
  SIDE_BG,
  SIDE_BORDER,
  SIDE_COLOR,
  TeamMessage,
  TeamQuestionCard,
  TeamReady,
} from "@/components/organisms/TeamQuestionCard";
import { useSound } from "@/lib/hooks/useSound";
import { useInsets, useLaneInset, type Insets } from "@/lib/hooks/useInsets";
import {
  countPieces,
  optionsOf,
  type Cell,
  type Lane,
  type Side,
} from "@/lib/morris/game";
import { ANSWER_CONTENT, ANSWER_GRID, answerTextClass, REPLAY_BTN } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { Check, Circle, X } from "lucide-react";
import type { BoardView } from "./MorrisScene";
import { MorrisVictory } from "./MorrisVictory";
import type { MorrisGame } from "./useMorrisGame";

export interface MorrisSceneProps {
  view: "tour" | "game";
  board: BoardView;
  insets: Insets;
  buttons: RefObject<(HTMLButtonElement | null)[]>;
  /** 沒有 WebGL，或顯示卡中途收走 */
  onFail: () => void;
}

export function MorrisStage({
  game,
  started,
  names,
  sound,
  onSettings,
  Scene,
}: {
  game: MorrisGame;
  /** 畫 3D 的元件，見 MorrisPage */
  Scene: ComponentType<MorrisSceneProps>;
  /** 按過開始；之前是設定頁：島在左邊轉，題目框還沒升上來 */
  started: boolean;
  names: [string, string];
  sound: boolean;
  onSettings: () => void;
}) {
  const { state } = game;
  const nameOf = (side: Side) =>
    side === "red" ? names[0] || "紅隊" : names[1] || "藍隊";
  const [lanes, laneInset] = useLaneInset();
  const [frame, insets] = useInsets();
  // 沒有 WebGL 或顯示卡中途收走：換回平面棋盤，題目與結果照常。
  // 一開始就先試，不等場景的程式載完才發現，畫面不會先排 3D 版再跳
  const [flat, setFlat] = useState(noWebGL);
  usePlaceSound(state.board, sound, flat);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const moving = state.phase === "move" ? state.movingSide : null;
  const relocating = moving ? countPieces(state.board, moving) >= 3 : false;
  const view = useMemo(
    () => (started
      ? { board: state.board, moving, relocating, selectedFrom: state.selectedFrom, winningLine: state.winningLine }
      : DEMO),
    [started, state.board, moving, relocating, state.selectedFrom, state.winningLine],
  );

  return (
    <div
      data-morris-board
      // 場景鋪滿整個螢幕，圓鈕浮在上面；手機的設定頁只有設定卡，場景先藏著準備
      className={cn(
        "@container relative flex w-full flex-col overflow-hidden md:h-svh md:min-h-[32rem]",
        flat && "bg-paper",
        !started && "max-md:hidden",
      )}
    >
      <section aria-label="棋盤" className="relative h-[27rem] shrink-0 md:absolute md:inset-0 md:h-auto">
        {!flat && (
          <Scene
            view={started ? "game" : "tour"}
            board={view}
            insets={insets}
            buttons={buttons}
            onFail={() => setFlat(true)}
          />
        )}
        {/* 3D 時九顆透明按鈕由引擎每幀擺到格子上，座標跟畫布一樣 */}
        {!flat && started && (
          <div data-morris-grid data-mover={moving ?? undefined} className="pointer-events-none absolute inset-0">
            {state.board.map((cell, index) => (
              <CellButton
                key={index}
                ref={(element) => { buttons.current[index] = element; }}
                index={index}
                cell={cell}
                game={game}
                moving={moving}
                relocating={relocating}
                nameOf={nameOf}
                className="pointer-events-auto absolute top-0 left-0 rounded-[14%] outline-offset-2 focus-visible:outline-4 focus-visible:outline-ink"
              />
            ))}
          </div>
        )}
        {/* 鏡頭照這一塊框棋盤：設定頁讓出頂列與設定卡，遊玩時把題目框上方的留白給棋盤 */}
        <div
          ref={frame}
          className={cn(
            "pointer-events-none absolute inset-0 grid place-items-center",
            started
              ? "top-[calc(env(safe-area-inset-top)+6rem)] md:inset-x-16 md:top-6"
              : "md:top-20 md:right-[calc(var(--setup-w)+0.75rem)] md:bottom-44 [#game-stage:fullscreen_&]:top-0",
          )}
          style={started && laneInset ? { bottom: `calc(${laneInset}px - 2.7cqw)` } : undefined}
        >
          {!started && flat && <DemoBoard />}
          {started && flat && <FlatBoard game={game} moving={moving} relocating={relocating} nameOf={nameOf} />}
          {started && !flat && <Callout game={game} />}
        </div>
        {started && (
          <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+4rem)] flex justify-center md:inset-x-16 md:top-2">
            <Status game={game} moving={moving} relocating={relocating} nameOf={nameOf} />
          </div>
        )}
      </section>

      <div
        ref={lanes}
        className={cn(
          "relative grid gap-3 p-3 transition-[translate,opacity,visibility] delay-150 duration-(--duration-slow) ease-out md:absolute md:inset-x-0 md:bottom-0 md:h-[min(26cqw,37%)] md:grid-cols-2 md:gap-[1.4cqw] md:p-[1.4cqw]",
          !started && "invisible translate-y-1/3 opacity-0 motion-reduce:translate-y-0",
        )}
      >
        <QuestionLane side="red" name={nameOf("red")} lane={state.lanes.red} game={game} nameOf={nameOf} />
        <QuestionLane side="blue" name={nameOf("blue")} lane={state.lanes.blue} game={game} nameOf={nameOf} />
      </div>

      {state.phase === "over" && state.result && state.result !== "draw" && (
        <div className="absolute inset-0 z-10">
          <MorrisVictory
            winner={state.result}
            winnerName={nameOf(state.result)}
            sound={sound}
            onRestart={game.restart}
            onSettings={onSettings}
          />
        </div>
      )}
      {state.phase === "over" && state.result === "draw" && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-paper/80 p-4">
          <dialog
            open
            aria-labelledby="morris-result-title"
            className="relative m-0 w-[min(100%,36rem)] rounded-2xl border-2 border-ink bg-card px-6 py-8 text-center text-ink shadow-lg md:px-10 md:py-10"
          >
            <p
              id="morris-result-title"
              data-morris-result-title
              className="text-display text-balance text-ink"
            >
              和局
            </p>
            <div className="mt-6 flex justify-center gap-2">
              <Button onClick={game.restart} className={REPLAY_BTN}>
                再玩一次
              </Button>
              <Button
                variant="outline"
                onClick={onSettings}
                className={REPLAY_BTN}
              >
                設定
              </Button>
            </div>
          </dialog>
        </div>
      )}
    </div>
  );
}

/** 棋從按下到碰到棋盤多久，對應 components/morris-lite/worker.ts：add 掉 520ms、drop 在七成時到底；move 搬 560ms、最後才放下 */
const DROP_LAND_MS = 520 * 0.7;
const MOVE_LAND_MS = 560;

/** 棋落到棋盤那一刻響；平面棋盤與減少動態時棋直接出現，立刻響 */
function usePlaceSound(board: Cell[], enabled: boolean, flat: boolean) {
  const { playFile } = useSound();
  const previous = useRef(board);
  useEffect(() => {
    const before = previous.current;
    previous.current = board;
    if (!enabled || before === board || !board.some(Boolean)) return;
    const instant = flat || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const moved = board.filter(Boolean).length === before.filter(Boolean).length;
    const timer = window.setTimeout(() => playFile("morris-place"), instant ? 0 : moved ? MOVE_LAND_MS : DROP_LAND_MS);
    return () => window.clearTimeout(timer);
  }, [board, enabled, flat, playFile]);
}

function noWebGL() {
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return !gl;
}

/** 設定頁巡禮時棋盤上擺幾枚棋，看得出是圈叉 */
const DEMO = {
  board: ["red", null, "blue", null, "red", null, "blue", null, null] as Cell[],
  moving: null,
  relocating: false,
  selectedFrom: null,
  winningLine: null,
};

/** 平面備援的設定頁：棋盤擺著幾枚示範棋，只給眼睛看 */
function DemoBoard() {
  return (
    <div aria-hidden className="grid aspect-square h-[min(70%,90cqw)] max-h-[32rem] grid-cols-3 grid-rows-3 gap-[3%] rounded-[6%] bg-paper p-[3%] shadow-md">
      {DEMO.board.map((cell, index) => (
        <div key={index} className="relative grid place-items-center rounded-[14%] bg-secondary">
          {cell && <Mark side={cell} className="absolute size-[58%]" />}
        </div>
      ))}
    </div>
  );
}

/** 誰在下棋、怎麼下，用那一隊的顏色貼在棋盤上方 */
function Status({
  game,
  moving,
  relocating,
  nameOf,
}: {
  game: MorrisGame;
  moving: Side | null;
  relocating: boolean;
  nameOf: (side: Side) => string;
}) {
  const { state } = game;
  if (!moving) return null;
  return (
    <p
      key={moving}
      aria-live="polite"
      className={cn(
        "quiz-enter flex items-center gap-[0.8cqw] rounded-full px-[1.8cqw] py-[0.4cqw] text-[clamp(1rem,1.7cqw,1.9rem)] font-bold text-paper shadow-md",
        SIDE_BG[moving],
      )}
    >
      {!relocating
        ? `${nameOf(moving)}，選一個空格放棋`
        : state.selectedFrom === null
          ? `${nameOf(moving)}，先點一枚自己的棋`
          : "再點一個空格放下去"}
    </p>
  );
}

/** READY 與開局倒數，疊在棋盤正中間 */
function Callout({ game }: { game: MorrisGame }) {
  const { state } = game;
  if (state.phase === "countdown" && state.countdown !== null)
    return (
      <p
        key={state.countdown}
        aria-live="assertive"
        className="territory-count rounded-3xl bg-paper/80 px-[3cqw] font-display text-[clamp(4rem,11cqw,11rem)] leading-none font-extrabold text-ink"
      >
        {state.countdown}
      </p>
    );
  if (state.phase === "ready")
    return (
      <p
        data-morris-ready-label
        className="animate-in fade-in-0 fill-mode-both rounded-3xl bg-paper/80 px-[3cqw] py-[1cqw] font-display text-[clamp(2.5rem,7cqw,7rem)] leading-none font-extrabold text-ink delay-300 duration-300"
      >
        READY?
      </p>
    );
  return null;
}

function QuestionLane({
  side,
  name,
  lane,
  game,
  nameOf,
}: {
  side: Side;
  name: string;
  lane: Lane;
  game: MorrisGame;
  nameOf: (side: Side) => string;
}) {
  const { state } = game;
  // 兩隊各看各的題目，不朗讀
  const question = lane.current;
  const disabled = state.phase !== "quiz" || lane.cooldown > 0;
  const answered = lane.feedback;
  const acting = state.phase === "move" && state.movingSide === side;
  const lockedOut = state.phase === "move" && state.movingSide !== side;
  const options = question ? optionsOf(question) : [];

  return (
    <TeamQuestionCard
      side={side}
      name={name}
      data-morris-lane={side}
      className={cn(acting ? "morris-action-lane" : "shadow-[0_0.6cqw_1.6cqw_rgb(0_0_0/0.22)]")}
    >
      {/* 倒數時框裡維持「準備好了 ✓」，大家看棋盤中央的倒數數字就好 */}
      {state.phase === "ready" || state.phase === "countdown" ? (
        <TeamReady name={name} ready={state.phase === "countdown" || state.ready[side]} onReady={() => game.markReady(side)} />
      ) : lane.exhausted ? (
        <TeamMessage title="題目已答完" body="等待另一隊完成題庫。" />
      ) : lane.waiting || !question ? (
        <TeamMessage title="等對方換題" body="下一題和對方相同，稍等一下。" />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col md:overflow-y-auto">
          <div className="flex flex-1 items-center border-b-2 border-dashed border-border pb-2">
            <p className="zhuyin-text text-[clamp(1.1rem,1.9cqw,2.2rem)] leading-[1.5] font-bold text-balance text-ink">
              {question.text}
            </p>
          </div>
          {/* 回饋夾在題目與選項之間、位置先留好：選項永遠貼在底部，學生站在電子白板前伸手就按得到 */}
          <div className="min-h-12 md:min-h-[2cqw]">
            {answered && (
              <AnswerFeedback
                correct={answered.correct}
                cooldown={lane.cooldown}
                explanation={question.explanation}
              />
            )}
          </div>
          <div className="relative">
            <div
              data-morris-answers={side}
              className={cn(
                ANSWER_GRID,
                "grid-cols-2 gap-[0.8cqw] transition-opacity duration-hover",
                lockedOut && "opacity-40",
              )}
            >
              {options.map((option, index) => {
                const isAnswer = option === question.answer;
                const isPicked = option === answered?.choice;
                return (
                  <ReleaseButton
                    key={`${question.id}-${index}`}
                    disabled={disabled}
                    aria-label={`${name}選 ${option}`}
                    onRelease={() => game.answer(side, option)}
                    className={cn(
                      ANSWER_CONTENT,
                      answerTextClass(option, "board"),
                      "min-h-12 rounded-xl border-2 px-3 py-1.5 font-bold shadow-sm md:min-h-[3.6cqw]",
                      "transition-[transform,background-color,border-color] duration-press ease-out",
                      !answered && cn(SIDE_BORDER[side], "bg-paper text-ink"),
                      // 答對、選錯用實心紅綠配白字，投影時後排也看得出來
                      answered && isAnswer && "border-success bg-success text-paper",
                      answered && isPicked && !isAnswer && "quiz-shake border-danger bg-danger text-paper",
                      answered && !isAnswer && !isPicked && "border-border bg-muted text-muted-foreground",
                      state.phase === "move" && !answered && "border-border bg-muted text-muted-foreground",
                    )}
                  >
                    {option}
                  </ReleaseButton>
                );
              })}
            </div>
            {lockedOut && state.movingSide && !answered && (
              <p className="text-caption pointer-events-none absolute inset-0 grid place-items-center">
                <span className="rounded-full bg-card px-3 py-1 text-muted-foreground shadow-sm">
                  暫停，等{nameOf(state.movingSide)}下棋
                </span>
              </p>
            )}
          </div>
        </div>
      )}
    </TeamQuestionCard>
  );
}

/** 正解已經由轉綠的選項標出來，這裡只講接下來會怎樣，再補解析 */
function AnswerFeedback({
  correct,
  cooldown,
  explanation,
}: {
  correct: boolean;
  cooldown: number;
  explanation?: string;
}) {
  return (
    <div
      data-morris-feedback={correct ? "correct" : "incorrect"}
      aria-live="assertive"
      className="quiz-enter pb-[1cqw]"
    >
      <div className="flex items-center gap-2">
        {correct ? (
          <Check aria-hidden className="size-5 shrink-0 text-success md:size-[1.8cqw]" strokeWidth={3} />
        ) : (
          <X aria-hidden className="size-5 shrink-0 text-danger md:size-[1.8cqw]" strokeWidth={3} />
        )}
        <p className={cn("text-[clamp(1rem,1.5cqw,1.6rem)] font-bold", correct ? "text-success-ink" : "text-danger-ink")}>
          {correct ? "正確" : `答錯了，${cooldown} 秒後換題`}
        </p>
        {correct && (
          <p className="ml-auto text-[clamp(0.85rem,1.2cqw,1.3rem)] text-muted-foreground">取得一個棋步</p>
        )}
      </div>
      {explanation && (
        <p className="mt-2 text-[clamp(0.85rem,1.2cqw,1.3rem)] text-muted-foreground">{explanation}</p>
      )}
    </div>
  );
}

/** 一格的按鈕：平面棋盤裡就是格子本身；3D 時是透明的，蓋在格子上 */
function CellButton({
  ref,
  index,
  cell,
  game,
  moving,
  relocating,
  nameOf,
  className,
  children,
}: {
  ref?: Ref<HTMLButtonElement>;
  index: number;
  cell: Cell;
  game: MorrisGame;
  moving: Side | null;
  relocating: boolean;
  nameOf: (side: Side) => string;
  className?: string;
  children?: ReactNode;
}) {
  const { state } = game;
  const hinted = Boolean(moving) && (relocating
    ? state.selectedFrom === null ? cell === moving : cell === null
    : cell === null);
  return (
    <button
      ref={ref}
      data-morris-cell={index}
      data-action-hint={hinted || undefined}
      type="button"
      aria-label={cell ? `${nameOf(cell)}的棋` : `空格 ${index + 1}`}
      disabled={state.phase !== "move"}
      onClick={() => game.chooseCell(index)}
      className={cn("disabled:pointer-events-none", className)}
    >
      {children}
    </button>
  );
}

/** 沒有 WebGL 時的平面棋盤 */
function FlatBoard({
  game,
  moving,
  relocating,
  nameOf,
}: {
  game: MorrisGame;
  moving: Side | null;
  relocating: boolean;
  nameOf: (side: Side) => string;
}) {
  const { state } = game;
  return (
    <div className="pointer-events-auto relative aspect-square h-[min(80%,90cqw)] max-h-[38rem]">
      <div
        data-morris-grid
        data-morris-flat
        data-mover={moving ?? undefined}
        className={cn(
          "grid size-full grid-cols-3 grid-rows-3 gap-[3%] rounded-[6%] bg-paper p-[3%] shadow-md transition-[box-shadow] duration-hover",
          moving && "morris-grid-active",
        )}
      >
        {state.board.map((cell, index) => {
          const selected = state.selectedFrom === index;
          const winning = state.winningLine?.includes(index);
          const hintPiece = Boolean(moving) && relocating && state.selectedFrom === null && cell === moving;
          const ghost = Boolean(moving) && cell === null && (!relocating || state.selectedFrom !== null);
          // 搬棋：還沒選時自己的棋都跳，選了之後只剩選到的那枚在跳；其他枚留隊色框，表示還能改選
          const ownPiece = relocating && cell === moving;
          const hopping = ownPiece && (state.selectedFrom === null || selected);
          return (
            <CellButton
              key={index}
              index={index}
              cell={cell}
              game={game}
              moving={moving}
              relocating={relocating}
              nameOf={nameOf}
              className={cn(
                "relative isolate grid size-full min-h-0 min-w-0 place-items-center overflow-hidden rounded-[14%] bg-secondary transition-[transform,background-color,box-shadow,opacity] duration-press ease-out active:scale-[0.97]",
                ownPiece && "morris-pick-cell",
                // 搬棋第一步：只有自己的棋是亮的，其他格子退到後面
                relocating && state.selectedFrom === null && !hintPiece && "opacity-40",
                selected && "morris-selected-cell",
                winning && "bg-warning-soft ring-4 ring-warning",
              )}
            >
              {cell ? (
                <Mark
                  key={cell}
                  side={cell}
                  className={cn("territory-count pointer-events-none absolute z-10 size-[58%]", hopping && "morris-pick-mark")}
                />
              ) : (
                // 可以下的空格浮出那一隊的淡記號，學生不用猜自己會下成什麼
                moving && ghost && (
                  <Mark side={moving} className="morris-ghost-mark pointer-events-none absolute z-10 size-[50%]" />
                )
              )}
            </CellButton>
          );
        })}
      </div>
      {state.phase === "ready" && (
        <p
          data-morris-ready-label
          className="pointer-events-none absolute inset-0 z-10 grid place-items-center text-[clamp(3rem,8.5cqw,9rem)] leading-none font-extrabold text-ink"
        >
          READY?
        </p>
      )}
      {state.phase === "countdown" && state.countdown !== null && (
        <p
          key={state.countdown}
          aria-live="assertive"
          className="territory-count pointer-events-none absolute inset-0 z-10 grid place-items-center font-display text-[clamp(4rem,11cqw,11rem)] leading-none font-extrabold text-ink"
        >
          {state.countdown}
        </p>
      )}
      {state.winningLine && <WinningStroke line={state.winningLine} />}
    </div>
  );
}

function Mark({ side, className }: { side: Side; className?: string }) {
  return side === "red" ? (
    <Circle aria-hidden strokeWidth={3.5} className={cn(SIDE_COLOR.red, className)} />
  ) : (
    <X aria-hidden strokeWidth={3.5} className={cn(SIDE_COLOR.blue, className)} />
  );
}

function WinningStroke({ line }: { line: number[] }) {
  const point = (index: number) => ({
    x: (index % 3) * 33.333 + 16.666,
    y: Math.floor(index / 3) * 33.333 + 16.666,
  });
  const from = point(line[0]);
  const to = point(line[2]);
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 100 100">
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke="var(--ink)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
