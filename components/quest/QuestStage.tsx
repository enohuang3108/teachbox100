"use client";

import { useEffect, useRef, useState } from "react";
import {
  SIDE_BORDER,
  SIDE_COLOR,
  TeamMessage,
  TeamQuestion,
  TeamQuestionCard,
  TeamReady,
} from "@/components/organisms/TeamQuestionCard";
import { MAX_HP, monsterHp, optionsOf, type Foe, type Side } from "@/lib/quest/game";
import { puppetFor, puppetFrame } from "@/lib/quest/puppet";
import { cn } from "@/lib/utils";
import { Heart } from "lucide-react";
import { Corridor, FLY_MS, lens, StoneWall, useCamera, useSize, WALK_MS } from "./Dungeon";
import { Puppet } from "./Puppet";
import { QuestResult } from "./QuestResult";
import type { QuestGame } from "./useQuestGame";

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
  const versus = state.rules.mode === "versus";

  return (
    <TeamQuestionCard
      side={side}
      name={name}
      data-quest-lane={side}
      // 一道實心的下緣陰影，像一張厚卡片立在走廊地板上
      className="shadow-[0_0.45cqw_0_rgb(0_0_0/0.14)]"
      // 比賽各隊一條心，放在自己的題目區，右邊寫這一隊打到第幾關；合作共用的心放在中間
      aside={
        versus && (
          <span className={cn("flex items-center gap-[0.8cqw] rounded-full border-[clamp(2px,0.3cqw,5px)] bg-card px-[0.9cqw] py-[0.3cqw]", SIDE_BORDER[side])}>
            <Hearts left={state.hearts[side]} total={state.rules.hearts} label={`${name}剩下的心`} />
            <span aria-hidden className="h-[1.4cqw] w-0.5 rounded-full bg-border" />
            <Level index={state.foes[side].index} total={state.rules.monsters} className={SIDE_COLOR[side]} />
          </span>
        )
      }
    >
      {state.phase === "ready" ? (
        <TeamReady name={name} ready={state.ready[side]} onReady={() => game.markReady(side)} />
      ) : state.phase === "countdown" ? (
        <TeamMessage title="準備出題" body="倒數結束後，兩隊會同時看到第一題。" />
      ) : lane.exhausted ? (
        <TeamMessage title="題目已答完" body={versus ? "等待另一隊完成題庫。" : "交給另一隊繼續打。"} />
      ) : lane.waiting || !question ? (
        <TeamMessage title="等對方換題" body="下一題和對方相同，稍等一下。" />
      ) : (
        <TeamQuestion
          side={side}
          name={name}
          question={question}
          options={optionsOf(question)}
          disabled={state.phase !== "quiz" || lane.cooldown > 0}
          feedback={lane.feedback}
          message={lane.feedback?.correct ? "打中了！" : `怪物反擊！${lane.cooldown} 秒後換題`}
          onAnswer={(option) => game.answer(side, option)}
        />
      )}
    </TeamQuestionCard>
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
