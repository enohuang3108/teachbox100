"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/atoms/shadcn/button";
import { MAX_HP, monsterHp, optionsOf, type Foe, type Side } from "@/lib/quest/game";
import { puppetFor, puppetFrame } from "@/lib/quest/puppet";
import { ANSWER_CONTENT, ANSWER_GRID, answerTextClass } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { Check, Heart, X } from "lucide-react";
import { Corridor, FLY_MS, lens, StoneWall, useCamera, useSize, WALK_MS } from "./Dungeon";
import { Puppet } from "./Puppet";
import { QuestResult } from "./QuestResult";
import type { QuestGame } from "./useQuestGame";

const SIDE_COLOR: Record<Side, string> = { red: "text-brand-red", blue: "text-brand-blue" };
const SIDE_BORDER: Record<Side, string> = { red: "border-brand-red", blue: "border-brand-blue" };
const SIDE_BG: Record<Side, string> = { red: "bg-brand-red", blue: "bg-brand-blue" };
const LETTERS = ["A", "B", "C", "D", "E", "F"];

export function QuestStage({
  game,
  names,
  sound,
  onSettings,
}: {
  game: QuestGame;
  names: [string, string];
  sound: boolean;
  onSettings: () => void;
}) {
  const { state } = game;
  const nameOf = (side: Side) => (side === "red" ? names[0] || "紅隊" : names[1] || "藍隊");
  const attack = useAttacks(game);

  return (
    <div
      data-quest-board
      // 場景鋪滿：寬度不受模板的 max-w-4xl 限制（globals.css），高度吃滿視窗扣掉頂列
      className="@container relative min-h-[52rem] w-full overflow-hidden rounded-2xl border border-border bg-paper md:h-[calc(100svh-8rem)] md:min-h-[32rem]"
    >
      {/* 走廊鋪滿整個畫面，兩隊的題目框並排壓在下方；手機版走廊在上、題目框往下排 */}
      <div className="flex h-full flex-col">
        <Arena game={game} attack={attack} />
        <div className="relative grid gap-3 p-3 md:absolute md:inset-x-0 md:bottom-0 md:h-[min(25cqw,44%)] md:grid-cols-2 md:gap-[1.4cqw] md:p-[1.4cqw]">
          <QuestionLane side="red" name={nameOf("red")} game={game} />
          <QuestionLane side="blue" name={nameOf("blue")} game={game} />
        </div>
      </div>

      {state.phase === "over" && state.result && (
        <div className="absolute inset-0 z-10">
          <QuestResult
            result={state.result}
            nameOf={nameOf}
            sound={sound}
            onRestart={game.restart}
            onSettings={onSettings}
          />
        </div>
      )}
    </div>
  );
}

/**
 * 答錯那一刻記下是哪一隊，怪物朝那一側撲過去；n 每次加一讓同一隊連錯也重播。
 * 撲完就清掉，下一隻怪物進場時才不會又撲一次
 */
function useAttacks(game: QuestGame) {
  const [attack, setAttack] = useState<{ side: Side; n: number } | null>(null);
  const count = useRef(0);
  const red = game.state.lanes.red.feedback;
  const blue = game.state.lanes.blue.feedback;
  const previous = useRef({ red, blue });
  useEffect(() => {
    for (const side of ["red", "blue"] as const) {
      const feedback = side === "red" ? red : blue;
      if (feedback && feedback !== previous.current[side] && !feedback.correct) {
        count.current += 1;
        setAttack({ side, n: count.current });
      }
    }
    previous.current = { red, blue };
  }, [red, blue]);
  useEffect(() => {
    if (!attack) return;
    const timeout = window.setTimeout(() => setAttack(null), 500);
    return () => window.clearTimeout(timeout);
  }, [attack]);
  return attack;
}

function QuestionLane({ side, name, game }: { side: Side; name: string; game: QuestGame }) {
  const { state } = game;
  const lane = state.lanes[side];
  const question = lane.current;
  const answered = lane.feedback;
  const disabled = state.phase !== "quiz" || lane.cooldown > 0;
  const options = question ? optionsOf(question) : [];
  const versus = state.rules.mode === "versus";

  return (
    <section
      aria-label={`${name}題目`}
      data-quest-lane={side}
      className={cn(
        // 粗隊色外框加一道實心的下緣陰影，像一張厚卡片立在走廊地板上；上緣留位置給標籤
        "relative mt-5 flex min-h-0 flex-col rounded-[clamp(1rem,1.6cqw,1.75rem)] border-[clamp(3px,0.35cqw,6px)] bg-card px-4 pt-6 pb-4 shadow-[0_0.45cqw_0_rgb(0_0_0/0.14)] md:mt-[1.4cqw] md:px-[1.4cqw] md:pt-[1.8cqw] md:pb-[1.2cqw]",
        SIDE_BORDER[side],
      )}
    >
      {/* 隊名與心做成卡在上緣外框上的標籤 */}
      <header className="pointer-events-none absolute inset-x-[1.2cqw] top-0 flex -translate-y-1/2 items-center justify-between gap-[0.8cqw]">
        <span className={cn("rounded-full px-[1.3cqw] py-[0.25cqw] font-display text-[clamp(1rem,1.7cqw,1.9rem)] font-extrabold text-paper", SIDE_BG[side])}>
          {name}
        </span>
        {/* 比賽各隊一條心，放在自己的題目區；合作共用的心放在中間 */}
        {/* 心的右邊寫這一隊打到第幾關 */}
        {versus && (
          <span className={cn("flex items-center gap-[0.8cqw] rounded-full border-[clamp(2px,0.3cqw,5px)] bg-card px-[0.9cqw] py-[0.3cqw]", SIDE_BORDER[side])}>
            <Hearts left={state.hearts[side]} total={state.rules.hearts} label={`${name}剩下的心`} />
            <span aria-hidden className="h-[1.4cqw] w-0.5 rounded-full bg-border" />
            <Level index={state.foes[side].index} total={state.rules.monsters} className={SIDE_COLOR[side]} />
          </span>
        )}
      </header>

      {state.phase === "ready" ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
          <Button
            size="lg"
            disabled={state.ready[side]}
            onClick={() => game.markReady(side)}
            className="h-auto min-h-14 min-w-40 rounded-full px-[2.5cqw] py-[1.2cqw] text-[clamp(1.1rem,1.7cqw,1.8rem)] transition-transform duration-press ease-out active:scale-[0.97]"
          >
            {state.ready[side] ? `${name}準備好了 ✓` : `${name}準備好了`}
          </Button>
        </div>
      ) : state.phase === "countdown" ? (
        <LaneMessage title="準備出題" body="倒數結束後，兩隊會同時看到第一題。" />
      ) : lane.exhausted ? (
        <LaneMessage title="題目已答完" body={versus ? "等待另一隊完成題庫。" : "交給另一隊繼續打。"} />
      ) : lane.waiting || !question ? (
        <LaneMessage title="等對方換題" body="下一題和對方相同，稍等一下。" />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* 題目靠左，下面一條虛線跟選項分開 */}
          <div className="flex flex-1 items-center border-b-2 border-dashed border-border pb-2">
            <p className="zhuyin-text text-[clamp(1.1rem,1.9cqw,2.2rem)] leading-[1.5] font-bold text-balance text-ink">
              {question.text}
            </p>
          </div>
          <div className="min-h-12 md:min-h-[3cqw]">
            {answered && (
              <AnswerFeedback
                correct={answered.correct}
                cooldown={lane.cooldown}
                explanation={answered.correct ? undefined : question.explanation}
              />
            )}
          </div>
          <div className={cn(ANSWER_GRID, "grid-cols-2 gap-[0.8cqw]")}>
            {options.map((option, index) => {
              const isAnswer = option === question.answer;
              const isPicked = option === answered?.choice;
              return (
                <button
                  key={`${option}-${index}`}
                  type="button"
                  disabled={disabled}
                  aria-label={`${name}選 ${option}`}
                  onPointerDown={(event) => {
                    if (event.button !== 0) return;
                    event.preventDefault();
                    game.answer(side, option);
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    game.answer(side, option);
                  }}
                  // 淡底色的長條，左邊一塊隊色的字母方塊；答完照舊：正解轉綠、選錯轉紅、其他變灰
                  className={cn(
                    "flex min-h-14 touch-manipulation items-center gap-[0.8cqw] rounded-xl px-2 py-2 text-left font-bold md:min-h-[3.6cqw] md:px-[0.6cqw] md:py-[0.4cqw]",
                    "transition-[transform,background-color] duration-press ease-out active:scale-[0.97] disabled:pointer-events-none",
                    !answered && "bg-ink/[0.06] text-ink hover:bg-brand-yellow/25",
                    answered && isAnswer && "bg-success text-paper dark:text-ink",
                    answered && isPicked && !isAnswer && "quiz-shake bg-danger text-paper dark:text-ink",
                    answered && !isAnswer && !isPicked && "bg-muted text-muted-foreground opacity-70",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-[clamp(1.75rem,2.6cqw,2.75rem)] shrink-0 place-items-center rounded-[0.6cqw] font-display text-[clamp(1rem,1.6cqw,1.7rem)] font-extrabold",
                      answered ? "bg-paper/25 text-current" : cn(SIDE_BG[side], "text-paper"),
                    )}
                  >
                    {LETTERS[index]}
                  </span>
                  <span className={cn(ANSWER_CONTENT, answerTextClass(option, "board"))}>
                  {option}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

/** 正解已經由轉綠的選項標出來，這裡只講怪物怎麼了 */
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
    <div data-quest-feedback={correct ? "correct" : "incorrect"} aria-live="assertive" className="quiz-enter pb-[1cqw]">
      <div className="flex items-center gap-2">
        {correct ? (
          <Check aria-hidden className="size-5 shrink-0 text-success md:size-[1.8cqw]" strokeWidth={3} />
        ) : (
          <X aria-hidden className="size-5 shrink-0 text-danger md:size-[1.8cqw]" strokeWidth={3} />
        )}
        <p className={cn("text-[clamp(1rem,1.5cqw,1.6rem)] font-bold", correct ? "text-success-ink" : "text-danger-ink")}>
          {correct ? "打中了！" : `怪物反擊！${cooldown} 秒後換題`}
        </p>
      </div>
      {explanation && (
        <p className="mt-2 text-[clamp(0.85rem,1.2cqw,1.3rem)] text-muted-foreground">{explanation}</p>
      )}
    </div>
  );
}

function LaneMessage({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <p className="text-[clamp(1.25rem,2.4cqw,2.6rem)] font-bold text-ink">{title}</p>
      <p className="mt-2 text-[clamp(0.95rem,1.4cqw,1.5rem)] text-muted-foreground">{body}</p>
    </div>
  );
}

function Arena({ game, attack }: { game: QuestGame; attack: { side: Side; n: number } | null }) {
  const { state } = game;
  const { mode, monsters, hearts } = state.rules;
  // 按「準備好了」、倒數完之前，走廊是空的；開打才從霧裡走出第一隻
  const waiting = state.phase === "ready" || state.phase === "countdown";

  return (
    <section aria-label="怪物" className="relative isolate h-[24rem] shrink-0 overflow-hidden md:absolute md:inset-0 md:h-auto">
      {mode === "coop" ? (
        <FoeView foe={state.foes.red} total={monsters} waiting={waiting} lunge={attack ? { toward: attack.side, n: attack.n } : null} />
      ) : (
        <div className="grid size-full grid-cols-2">
          {(["red", "blue"] as const).map((side) => (
            <FoeView
              key={side}
              foe={state.foes[side]}
              total={monsters}
              waiting={waiting}
              side={side}
              lunge={attack?.side === side ? { toward: side, n: attack.n } : null}
            />
          ))}
        </div>
      )}
      {/* 比賽兩條走廊中間用一道石牆隔開 */}
      {mode === "versus" && <StoneWall className="absolute inset-y-0 left-1/2 z-[1] w-[clamp(2rem,3.6cqw,4.5rem)] -translate-x-1/2 md:bottom-[calc(min(25cqw,44%)-2cqw)]" />}
      {/* READY? 與倒數放在場景正中間（桌機扣掉下方題目框那一截） */}
      {(state.phase === "ready" || (state.phase === "countdown" && state.countdown !== null)) && (
        <div className="absolute inset-0 z-[2] grid place-items-center md:bottom-[min(25cqw,44%)]">
          {state.phase === "countdown" ? (
            <p
              key={state.countdown}
              aria-live="assertive"
              className="territory-count font-display text-[clamp(4rem,11cqw,11rem)] leading-none font-extrabold text-ink"
            >
              {state.countdown}
            </p>
          ) : (
            <p className="font-display text-[clamp(2.5rem,7cqw,7rem)] leading-none font-extrabold text-ink">READY?</p>
          )}
        </div>
      )}
      {mode === "coop" && state.phase === "quiz" && (
        <div className="absolute inset-x-0 top-0 z-[2] grid place-items-center pt-3 md:pt-[1.4cqw]">
          <div className="flex items-center gap-[1cqw] rounded-full bg-card/90 px-[1.4cqw] py-[0.5cqw] shadow-sm">
            <Hearts left={state.hearts.red} total={hearts} label="兩隊剩下的心" large />
            <span aria-hidden className="h-[2cqw] w-0.5 rounded-full bg-border" />
            <Level index={state.foes.red.index} total={monsters} className="text-ink" large />
          </div>
        </div>
      )}
    </section>
  );
}

/** 怪物站在走廊中間的地板上，大小與位置用走廊同一組透視換算 */
function placeMonster(width: number, height: number) {
  const { cx, cy, f } = lens(width, height);
  // 腳踩在畫面一半高的地板上，題目框才不會蓋到
  const feet = height * 0.5;
  const z = (f * 0.75) / (feet - cy);
  const size = (f * 1.3) / z;
  const top = feet - (size * 110) / 120;
  return { left: cx - size / 2, top, size, flyY: cy - (top + size / 2) };
}

/**
 * 一條走廊加一隻怪物。打倒時那隻往走廊深處飛走（飛到消失點），鏡頭接著往前走一段，下一隻從霧裡走出來。
 * 被打倒的那隻另外畫一份飛走，新的一隻等鏡頭走完才進場
 */
function FoeView({
  foe,
  total,
  side,
  lunge,
  waiting = false,
}: {
  foe: Foe;
  total: number;
  side?: Side;
  waiting?: boolean;
  lunge: { toward: Side; n: number } | null;
}) {
  const cleared = foe.index >= total;
  const maxHp = cleared ? 0 : monsterHp(foe.index, total);
  // 換怪物當下就記下倒下的那隻（render 中更新，不等 effect），新怪物第一格就不會先閃出來
  const [shown, setShown] = useState(foe.index);
  const [fallen, setFallen] = useState<number | null>(null);
  if (foe.index !== shown) {
    setFallen(foe.index > shown ? shown : null);
    setShown(foe.index);
  }
  const camera = useCamera(Math.min(foe.index, total));
  const [ref, size] = useSize<HTMLDivElement>();
  const spot = size && placeMonster(size.width, size.height);

  return (
    <div ref={ref} data-quest-foe={side ?? "shared"} className="relative size-full overflow-hidden">
      {size && spot && (
        <>
          <Corridor width={size.width} height={size.height} camera={camera} />
          <div
            className="absolute"
            // 第一隻在開打時直接走出來；之後每一隻等上一隻飛走、鏡頭走完才出來
            style={{ left: spot.left, top: spot.top, width: spot.size, height: spot.size, ["--fly-y" as string]: `${spot.flyY}px`, ["--enter-delay" as string]: foe.index > 0 ? `${FLY_MS + WALK_MS}ms` : "0ms" }}
          >
            {fallen !== null && (
              <Puppet
                key={`fallen-${fallen}`}
                kind={puppetFor(fallen, total)}
                knocked
                className="quest-defeat absolute inset-0 size-full"
                onAnimationEnd={() => setFallen(null)}
              />
            )}
            {!cleared && !waiting && (
              // 換一隻就重新掛載播進場（第一隻在開打那一刻掛上去）；扣血與撲擊各自用 key 重播
              <div key={foe.index} className="quest-enter absolute inset-0">
                <div key={`hit-${foe.hp}`} className={cn("size-full", foe.hp < maxHp && "quest-hit")}>
                  <div
                    key={lunge ? `lunge-${lunge.n}` : "idle"}
                    data-toward={lunge?.toward}
                    className={cn("size-full", lunge && "quest-lunge")}
                  >
                    <Puppet kind={puppetFor(foe.index, total)} className="size-full" />
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}
      {/* 怪物的血像名牌一樣浮在頭上（第幾關寫在題目框的心旁邊）；開打前怪物還沒出來，名牌也不顯示 */}
      {!waiting && (
      <div
        className="absolute left-1/2 flex -translate-x-1/2 -translate-y-full items-center gap-[0.8cqw] rounded-full bg-card/90 px-[1.2cqw] py-[0.5cqw] shadow-sm"
        // 貼著角色頭頂（各角色頭頂在方框裡的高度不同），往上留一點空
        style={{ top: spot ? spot.top + spot.size * puppetFrame(puppetFor(Math.min(foe.index, total - 1), total)).headroom - 6 : "10%" }}
      >
        {cleared ? (
          <p className={cn("text-[clamp(0.8rem,1.1cqw,1.2rem)] font-bold whitespace-nowrap", side ? SIDE_COLOR[side] : "text-muted-foreground")}>全部打倒！</p>
        ) : (
          <HpBar hp={foe.hp} max={maxHp} />
        )}
      </div>
      )}
    </div>
  );
}

/** 打到第幾關；全部打完就停在最後一關 */
function Level({ index, total, className, large }: { index: number; total: number; className?: string; large?: boolean }) {
  return (
    <span className={cn("font-display font-extrabold whitespace-nowrap tabular-nums", large ? "text-[clamp(1.1rem,1.9cqw,2rem)]" : "text-[clamp(0.9rem,1.4cqw,1.5rem)]", className)}>
      {`第 ${Math.min(index + 1, total)} / ${total} 關`}
    </span>
  );
}

/** 怪物還剩幾滴血：一排紅色小圓點，打掉的變成空心 */
function HpBar({ hp, max }: { hp: number; max: number }) {
  if (max === 0) return null;
  return (
    <div role="img" aria-label={`怪物還有 ${hp} 滴血`} className="flex gap-[0.35cqw]">
      {Array.from({ length: max || MAX_HP }, (_, i) => (
        <span
          key={i}
          className={cn(
            "size-[clamp(0.6rem,0.95cqw,1rem)] rounded-full border-2 border-brand-red transition-[background-color] duration-hover",
            i < hp ? "bg-brand-red" : "bg-transparent",
          )}
        />
      ))}
    </div>
  );
}

function Hearts({ left, total, label, large }: { left: number; total: number; label: string; large?: boolean }) {
  return (
    <div role="img" aria-label={`${label} ${left} 顆`} className="flex items-center gap-[0.3cqw]">
      {Array.from({ length: total }, (_, i) => (
        <Heart
          key={i}
          aria-hidden
          className={cn(
            large ? "size-[clamp(1.6rem,3cqw,3rem)]" : "size-[clamp(1.1rem,1.9cqw,2rem)]",
            i < left ? "fill-brand-red text-brand-red" : "quest-heart-lost fill-transparent text-border",
          )}
          strokeWidth={2.5}
        />
      ))}
    </div>
  );
}
