"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/atoms/shadcn/button";
import { MAX_HP, monsterHp, optionsOf, type Foe, type Side } from "@/lib/quest/game";
import { ANSWER_CONTENT, ANSWER_GRID, answerTextClass } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { Check, Heart, X } from "lucide-react";
import { Doorway, DungeonWall } from "./Dungeon";
import { Monster } from "./Monster";
import { QuestResult } from "./QuestResult";
import type { QuestGame } from "./useQuestGame";

const SIDE_COLOR: Record<Side, string> = { red: "text-brand-red", blue: "text-brand-blue" };
const SIDE_BORDER: Record<Side, string> = { red: "border-brand-red", blue: "border-brand-blue" };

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
      className="@container relative min-h-[52rem] w-full overflow-hidden rounded-2xl border border-border bg-paper md:aspect-video md:min-h-0"
    >
      <div className="grid h-full gap-3 p-3 md:grid-cols-[minmax(0,1fr)_40cqw_minmax(0,1fr)] md:gap-[1.4cqw] md:p-[1.4cqw]">
        <QuestionLane side="red" name={nameOf("red")} game={game} />
        <Arena game={game} attack={attack} />
        <QuestionLane side="blue" name={nameOf("blue")} game={game} />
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
        "relative flex min-h-0 flex-col rounded-2xl border-[3px] bg-card p-4 shadow-sm md:p-[1.4cqw]",
        SIDE_BORDER[side],
      )}
    >
      <header className="flex items-center justify-between gap-[0.8cqw]">
        <span className={cn("font-display text-[clamp(1.1rem,1.9cqw,2rem)] font-extrabold", SIDE_COLOR[side])}>
          {name}
        </span>
        {/* 比賽各隊一條心，放在自己的題目區；合作共用的心放在中間 */}
        {versus && <Hearts left={state.hearts[side]} total={state.rules.hearts} label={`${name}剩下的心`} />}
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
          <div className="flex flex-1 items-center justify-center py-4">
            <p className="zhuyin-text text-center text-[clamp(1.25rem,2.6cqw,3rem)] leading-[1.5] font-bold text-balance text-ink">
              {question.text}
            </p>
          </div>
          <div className="min-h-12 md:min-h-[4cqw]">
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
                  className={cn(
                    ANSWER_CONTENT,
                    answerTextClass(option, "board"),
                    "min-h-14 touch-manipulation rounded-xl border-2 px-3 py-2 font-bold shadow-sm md:min-h-[5cqw]",
                    "transition-[transform,background-color,border-color] duration-press ease-out active:scale-[0.97] disabled:pointer-events-none",
                    !answered && cn(SIDE_BORDER[side], "bg-paper text-ink"),
                    answered && isAnswer && "border-success bg-success text-paper dark:text-ink",
                    answered && isPicked && !isAnswer && "quiz-shake border-danger bg-danger text-paper dark:text-ink",
                    answered && !isAnswer && !isPicked && "border-border bg-muted text-muted-foreground",
                  )}
                >
                  {option}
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

  return (
    <section
      aria-label="怪物"
      className="relative isolate order-first flex min-h-0 flex-col items-center justify-center gap-[1.2cqw] overflow-hidden rounded-2xl p-4 md:order-none md:p-[1.4cqw]"
    >
      <DungeonWall high={mode === "versus"} />
      <div className="grid min-h-12 place-items-center md:min-h-[4cqw]">
        {state.phase === "countdown" && state.countdown !== null ? (
          <p
            key={state.countdown}
            aria-live="assertive"
            className="territory-count font-display text-[clamp(3rem,8cqw,8rem)] leading-none font-extrabold text-ink"
          >
            {state.countdown}
          </p>
        ) : state.phase === "ready" ? (
          <p className="font-display text-[clamp(2rem,5cqw,5rem)] leading-none font-extrabold text-ink">READY?</p>
        ) : mode === "coop" ? (
          <Hearts left={state.hearts.red} total={hearts} label="兩隊剩下的心" large />
        ) : (
          <p className="text-[clamp(0.95rem,1.4cqw,1.5rem)] text-muted-foreground">答對就打一下</p>
        )}
      </div>

      {mode === "coop" ? (
        <FoeSlot foe={state.foes.red} total={monsters} lunge={attack ? { toward: attack.side, n: attack.n } : null} large />
      ) : (
        <div className="grid w-full grid-cols-2 gap-[1cqw]">
          {(["red", "blue"] as const).map((side) => (
            <FoeSlot
              key={side}
              foe={state.foes[side]}
              total={monsters}
              side={side}
              lunge={attack?.side === side ? { toward: side, n: attack.n } : null}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/** 一隻怪物：血條、本體、第幾隻。被打倒的那隻另外畫一份倒下去，新的一隻從後面走出來 */
function FoeSlot({
  foe,
  total,
  side,
  lunge,
  large,
}: {
  foe: Foe;
  total: number;
  side?: Side;
  lunge: { toward: Side; n: number } | null;
  large?: boolean;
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

  // 拱門比怪物高出約兩成，上方留出位置，不壓到上面的心
  const size = large ? "mt-[5cqw] w-[min(100%,26cqw)]" : "mt-[3.4cqw] w-[min(100%,17cqw)]";

  return (
    <div data-quest-foe={side ?? "shared"} className="flex w-full flex-col items-center gap-[0.8cqw]">
      <div className={cn("relative aspect-square", size)}>
        <Doorway />
        {fallen !== null && (
          <Monster
            key={`fallen-${fallen}`}
            index={fallen}
            total={total}
            className="quest-defeat absolute inset-0 size-full"
            onAnimationEnd={() => setFallen(null)}
          />
        )}
        {!cleared && (
          // 換一隻就重新掛載播進場；扣血與撲擊各自用 key 重播
          // 進場 class 一直掛著：key 換了才重新掛載播一次，倒下動畫結束也不會把它截斷；第一隻不播
          <div key={foe.index} className={cn("absolute inset-0", foe.index > 0 && "quest-enter")}>
            <div
              key={`hit-${foe.hp}`}
              className={cn("size-full", foe.hp < maxHp && "quest-hit")}
            >
              <div
                key={lunge ? `lunge-${lunge.n}` : "idle"}
                data-toward={lunge?.toward}
                className={cn("size-full", lunge && "quest-lunge")}
              >
                <Monster index={foe.index} total={total} className="size-full" />
              </div>
            </div>
          </div>
        )}
      </div>
      {/* 血條和第幾隻像名牌一樣放在怪物腳下；放頭上會壓到拱門 */}
      <HpBar hp={cleared ? 0 : foe.hp} max={maxHp} />
      <p className={cn("text-[clamp(0.85rem,1.3cqw,1.4rem)] font-bold tabular-nums", side ? SIDE_COLOR[side] : "text-muted-foreground")}>
        {cleared ? "全部打倒！" : `第 ${foe.index + 1} / ${total} 關`}
      </p>
    </div>
  );
}

function HpBar({ hp, max }: { hp: number; max: number }) {
  return (
    <div role="img" aria-label={`怪物還有 ${hp} 滴血`} className="flex h-[clamp(0.6rem,1cqw,1rem)] gap-[0.3cqw]">
      {Array.from({ length: max || MAX_HP }, (_, i) => (
        <span
          key={i}
          className={cn(
            "w-[clamp(1.4rem,2.6cqw,2.8rem)] rounded-full transition-[background-color] duration-hover",
            // 怪物的血用墨色，跟隊伍的紅心分開
            i < hp ? "bg-ink" : "bg-ink/15",
            max === 0 && "invisible",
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
