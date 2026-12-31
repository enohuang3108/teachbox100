"use client";

import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { Diamond, Flame, Heart, Hourglass, Snowflake, Sword, Zap } from "lucide-react";
import { pages, type PageWithKey } from "@/app/pages.config";
import { ReleaseButton } from "@/components/atoms/ReleaseButton";
import { Button } from "@/components/atoms/shadcn/button";
import { usePause } from "@/components/molecules/PlayBar";
import { QuestResult } from "@/components/organisms/QuestResult";
import { SIDE_BORDER, SIDE_COLOR, TeamMessage, TeamQuestion, TeamQuestionCard } from "@/components/organisms/TeamQuestionCard";
import { foeName } from "@/components/quest/foes";
import { QuestStage, type QuestView, type SceneProps } from "@/components/quest/QuestStage";
import { SetupPanel } from "@/components/quest/SetupPanel";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { useInsets, useLaneInset } from "@/lib/hooks/useInsets";
import { loadSounds, useSound } from "@/lib/hooks/useSound";
import {
  answer,
  chooseWeapon,
  canRest,
  rest,
  RULES,
  TIER,
  fullHp,
  isBoss,
  next,
  optionsOf,
  poolsOf,
  retry,
  startRun,
  weaponsOf,
  type Run,
  type Weapon,
} from "@/lib/quest/game";
import { useQuestProgress, useQuestStore } from "@/lib/quest/store";
import { DEFAULT_QUESTIONS } from "@/lib/questions/default-questions";
import { clearReview, logAnswer } from "@/lib/questions/review";
import { activeQuestions, useSelectedBank } from "@/lib/questions/library";
import type { Question } from "@/lib/questions/types";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { cn } from "@/lib/utils";

const pageInfo: PageWithKey = { ...pages["quiz-quest"], key: "quiz-quest" };

/** 石像崩塌、核心炸開之後才貼「闖關成功」 */
const WIN_REVEAL_MS = 3600;

const ATTACKS = {
  light: { name: "疾風斬", icon: Sword, color: "bg-brand-green text-paper" },
  ice: { name: "冰晶槍", icon: Snowflake, color: "bg-brand-blue text-paper" },
  heavy: { name: "火隕石", icon: Flame, color: "bg-brand-red text-paper" },
  thunder: { name: "落雷擊", icon: Zap, color: "bg-brand-yellow text-primary-foreground" },
};

const ATTACK_SOUND = { light: "quest-slash", ice: "quest-smash", heavy: "quest-meteor", thunder: "quest-thunder" } as const satisfies Record<Weapon, string>;

/** Scene 是畫 3D 的那一個（three.js 或自己的引擎）；canvas 是自己引擎的畫布，伺服器 HTML 就要有，放在最外層 */
export function QuestGame({ Scene, canvas }: { Scene: ComponentType<SceneProps>; canvas?: (started: boolean) => ReactNode }) {
  // persist 要等 client 才有資料；SEO 區塊在 PageTemplate 裡照常 SSR，只擋遊戲本體
  const [hydrated, setHydrated] = useState(false);
  const [started, setStarted] = useState(false);
  const [approaching, setApproaching] = useState(false);
  const [setupOpen, setSetupOpen] = useState(true);
  const pause = usePause();
  const frozen = setupOpen || pause.frozen;
  useEffect(() => {
    setHydrated(true);
    // 重新整理時這一局還在，直接回到遊戲
    const { run, setup } = useQuestProgress.getState();
    if (run || setup) {
      setStarted(true);
      setSetupOpen(false);
    }
  }, []);

  const { bankId, cap, monsters, hearts, sound, setSound } = useQuestStore();
  useEffect(() => {
    if (sound && started) loadSounds(...Object.values(ATTACK_SOUND), "quest-hurt-quick", "quest-hurt");
  }, [sound, started]);
  useSharedSetup("quiz-quest", (setup, bankId) => {
    useQuestStore.setState({
      bankId,
      cap: setup.cap,
      monsters: setup.monsters,
      hearts: setup.hearts,
    });
    setSetupOpen(true);
  }, {
    losing: () => {
      const { run } = useQuestProgress.getState();
      // 輸了還能從這一隻再挑戰，也算還沒結束
      return run && run.result !== "win" ? "玩到一半的進度" : null;
    },
    leave: () => exit(),
  });

  // 設定卡改的是 store；roundSetup 是這一局開始時的設定，不一樣就要重新開始。音效不放進來
  const draft = { bankId, cap, monsters, hearts };
  // 重新整理時用這一局開始時存下的設定，不然半路改過設定卡就會換題庫
  const [roundSetup, setRoundSetup] = useState(() => useQuestProgress.getState().setup ?? draft);
  const picked = useSelectedBank(bankId);
  const bank = useMemo(() => (picked ? activeQuestions(picked) : DEFAULT_QUESTIONS), [picked]);
  const roundBank = useQuestProgress((state) => state.bank) ?? bank;
  const changed = useMemo(
    () => JSON.stringify([bankId, cap, monsters, hearts, bank]) !== JSON.stringify([roundSetup.bankId, roundSetup.cap, roundSetup.monsters, roundSetup.hearts, roundBank]),
    [bankId, cap, monsters, hearts, bank, roundSetup, roundBank],
  );
  const pools = useMemo(() => poolsOf(roundBank, roundSetup.cap), [roundBank, roundSetup.cap]);
  const weapons = weaponsOf(pools);

  // 作答先存檔，畫面等到打中再結算，避免招式飛到一半怪物就消失。
  const saved = useQuestProgress((state) => state.run);
  const [pending, setPending] = useState<Run | null>(null);
  const run = pending ?? saved;
  const waiting = started && !saved;
  const setRun = (next: Run | null) => useQuestProgress.setState(next ? { run: next } : { run: null, setup: null, bank: undefined });
  const sfx = useSound();

  // 過關先看石像崩塌，再貼結果
  const [revealed, setRevealed] = useState(false);
  const won = run?.result === "win";
  useEffect(() => {
    if (!won) { setRevealed(false); return; }
    const timer = setTimeout(() => setRevealed(true), WIN_REVEAL_MS);
    return () => clearTimeout(timer);
  }, [won]);

  // 巡覽山谷時只保存設定。此時重新整理仍要等「開始挑戰」，不跳到第一隻怪。
  const prepare = (setup: typeof draft, bank: Question[]) => {
    clearReview("quiz-quest");
    setApproaching(false);
    setPending(null);
    setRoundSetup(setup);
    useQuestProgress.setState({ run: null, setup, bank });
    setSetupOpen(false);
    setStarted(true);
  };
  const begin = () => prepare(draft, bank);
  const restart = () => prepare(roundSetup, roundBank);
  const challenge = () => {
    setApproaching(true);
    setRun(startRun({ monsters: roundSetup.monsters, hearts: roundSetup.hearts }));
  };
  const advance = (current: Run) => {
    const after = next(current);
    setApproaching(after.stage !== current.stage);
    setRun(after);
  };
  /** 回到剛才那一局；設定改回這一局用的 */
  const resume = () => {
    useQuestStore.setState(roundSetup);
    setSetupOpen(false);
  };
  const exit = () => {
    setApproaching(false);
    setPending(null);
    setRun(null);
    setStarted(false);
    setSetupOpen(true);
  };

  const pick = (weapon: Weapon) => run && setRun(chooseWeapon(run, weapon, pools));
  const attack = useRef<(typeof ATTACK_SOUND)[Weapon] | "quest-hurt" | "quest-hurt-quick" | null>(null);
  const reply = (choice: string) => {
    if (!run || pending) return;
    const after = answer(run, choice);
    if (after === run) return;
    if (sound) (after.feedback?.correct ? sfx.playCorrectSound : sfx.playWrongSound)();
    logAnswer("quiz-quest", run.question!, { choice, correct: !!after.feedback?.correct });
    // 一個檔就是整招：從出招響到打中，照 route.ts 的 contactTime 對好的
    if (sound && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      attack.current = after.feedback?.correct ? ATTACK_SOUND[run.weapon!] : isBoss(run) ? "quest-hurt" : "quest-hurt-quick";
      sfx.playFile(attack.current);
    }
    setPending(run);
    setRun(after);
  };
  const contact = (animated: boolean) => {
    if (!pending) return;
    // 3D 畫不出來、沒有演出招時不響
    if (!animated && attack.current) sfx.stopFile(attack.current);
    setPending(null);
  };

  const [frame, insets] = useInsets();
  const [lane, laneInset] = useLaneInset();
  const demo = useMemo<QuestView>(
    () => ({ monsters, stage: 0, hp: 2, shield: true, weapon: null, feedback: null, result: null }),
    [monsters],
  );
  const over = !!run?.result;
  const panel = !started ? (
    <SetupPanel playing={false} startLabel="開始闖關" onStart={begin} />
  ) : over ? (
    <SetupPanel playing startLabel="重新開始" onStart={begin} cancel={{ label: "回到結果", onClick: resume }} />
  ) : changed ? (
    <SetupPanel
      playing
      startLabel="重新開始"
      onStart={begin}
      cancel={{ label: "不改了，繼續", onClick: resume }}
      note="改了題庫或規則，要重新開始"
    />
  ) : (
    <SetupPanel playing startLabel="繼續闖關" onStart={resume} note="怪物停著等" />
  );

  const name = run ? foeName(run.stage, run.monsters) : "";
  const boss = run ? isBoss(run) : false;

  return (
    <PageTemplate
      page={pageInfo}
      setup={{
        open: hydrated && setupOpen,
        started,
        panel,
        onClose: resume,
        play: {
          pause,
          phoneRow: true,
          sound,
          onSound: setSound,
          onSettings: () => setSetupOpen(true),
          onRestart: restart,
          onExit: exit,
        },
      }}
    >
      {canvas?.(started)}
      {hydrated && (
        <div className={cn("@container relative flex w-full flex-col overflow-hidden md:h-svh md:min-h-[32rem]", !started && "max-md:hidden")}>
          <section aria-label="闖關浮島" className="relative h-[min(34rem,62svh)] shrink-0 md:absolute md:inset-0 md:h-auto">
            <QuestStage
              Scene={Scene}
              view={!started ? "tour" : waiting ? "ready" : "game"}
              state={started && saved ? saved : demo}
              insets={insets}
              approaching={approaching}
              onApproach={setApproaching}
              onContact={contact}
            />
            {/* 鏡頭照這一塊框怪物：設定頁讓出頂列與設定卡，遊玩時讓出圓鈕與題目框 */}
            <div
              ref={frame}
              className={cn(
                "pointer-events-none absolute inset-0",
                started
                  ? "top-[calc(env(safe-area-inset-top)+5rem)] md:inset-x-16 md:top-6"
                  : "md:top-20 md:right-[calc(var(--setup-w)+0.75rem)] md:bottom-10 [#game-stage:fullscreen_&]:top-0",
              )}
              style={started && laneInset && !over ? { bottom: laneInset } : undefined}
            />
          </section>

          {waiting ? (
            <div inert={frozen} className="relative flex justify-center p-6 md:absolute md:inset-x-0 md:bottom-[10%]">
              <Button
                size="lg"
                className="min-h-14 rounded-full px-8 text-xl font-bold shadow-md"
                onClick={challenge}
              >
                開始挑戰
              </Button>
            </div>
          ) : started && run?.result === "lose" ? (
            <QuestResult
              unit="quiz-quest"
              result="lose"
              nameOf={() => ""}
              sound={sound}
              restartLabel={boss ? "再挑戰 Boss" : "從這一隻再挑戰"}
              onRestart={() => setRun(retry(run))}
              onSettings={() => setSetupOpen(true)}
            />
          ) : started && won ? (
            revealed && (
              <QuestResult unit="quiz-quest" result="win" nameOf={() => ""} sound={sound} onRestart={restart} onSettings={() => setSetupOpen(true)} />
            )
          ) : started && run && (
            <div
              ref={lane}
              inert={frozen || approaching}
              className={cn(
                "relative flex flex-col items-center gap-2 p-3 md:absolute md:inset-x-0 md:bottom-0 md:p-[1.4cqw]",
                approaching && "invisible",
              )}
            >
              <TeamQuestionCard
                side="blue"
                name="勇者"
                hideName
                badge={<Health left={run.life} max={run.hearts} />}
                aside={<Health name={name} left={run.hp} max={fullHp(run)} shield={boss && run.shield} />}
                className="w-full max-w-4xl text-left shadow-md md:w-[60cqw]"
              >
                {weapons.length === 0 ? (
                  <TeamMessage title="目前題庫沒有符合難度的題目" body="請調整設定。" />
                ) : !run.question ? (
                  <WeaponChoice
                    weapons={weapons}
                    target={name}
                    cooldowns={run.cooldowns}
                    onPick={pick}
                    onRest={canRest(run, pools) ? () => setRun(rest(run, pools)) : undefined}
                  />
                ) : (
                  <TeamQuestion
                    side="blue"
                    name=""
                    heading="h2"
                    question={run.question}
                    options={optionsOf(run.question)}
                    disabled={!!run.feedback || !!pending}
                    feedback={run.feedback}
                    message={messageOf(run, name)}
                    next={run.feedback && (
                      <Button size="lg" className="min-h-12 rounded-full px-6 text-lg font-bold" onClick={() => advance(run)}>
                        {nextLabel(run)}
                      </Button>
                    )}
                    onAnswer={reply}
                  />
                )}
              </TeamQuestionCard>
            </div>
          )}
        </div>
      )}
    </PageTemplate>
  );
}

function WeaponChoice({ weapons, target, cooldowns, onPick, onRest }: {
  weapons: Weapon[];
  target: string;
  cooldowns: Run["cooldowns"];
  onPick: (weapon: Weapon) => void;
  onRest?: () => void;
}) {
  return (
    <div className="flex flex-col gap-[clamp(0.5rem,1cqw,1rem)]">
      <h2 className="text-[clamp(1.1rem,1.9cqw,2.2rem)] font-bold text-ink">
        {onRest ? "招式都在冷卻中" : `用哪一招攻擊${target}？`}
      </h2>
      <div className={cn("grid grid-cols-2 gap-[clamp(0.5rem,0.8cqw,1rem)]", weapons.length === 4 && "@min-[68rem]:grid-cols-4")}>
        {weapons.map((weapon) => {
          const { name, icon: Icon, color } = ATTACKS[weapon];
          const tier = TIER[weapon];
          const { damage, cooldown } = RULES[tier];
          const left = cooldowns?.[weapon];
          const level = tier === "heavy" ? "困難" : "簡單／普通";
          return (
            <ReleaseButton
              key={weapon}
              disabled={!!left}
              onRelease={() => onPick(weapon)}
              aria-label={left ? `${name}，冷卻剩 ${left} 回合` : `${name}，${level}題，攻擊力 ${damage}，冷卻 ${cooldown} 回合`}
              className="flex flex-col items-center justify-center gap-1 rounded-[clamp(0.9rem,1.3cqw,1.55rem)] bg-ink/[0.06] px-1 py-2 text-ink transition-[transform,background-color] duration-press ease-out hover:bg-brand-yellow/25 active:scale-[0.97] disabled:bg-muted disabled:text-muted-foreground data-pressed:bg-brand-yellow/40"
            >
              <span className="flex items-center gap-2 text-[clamp(1.1rem,1.65cqw,1.8rem)] font-extrabold">
                <span className={cn("grid size-[clamp(1.8rem,2.6cqw,2.75rem)] place-items-center rounded-full", left ? "bg-ink/10" : color)}>
                  <Icon aria-hidden className="size-3/5" strokeWidth={2.5} />
                </span>
                {name}
              </span>
              <span className="flex items-center gap-1 text-[clamp(0.8rem,1.05cqw,1.05rem)] text-muted-foreground max-[350px]:text-xs">
                {left ? <><Hourglass aria-hidden className="size-4" />冷卻剩 {left} 回合</> : `${level}・攻擊力 ${damage}`}
              </span>
            </ReleaseButton>
          );
        })}
      </div>
      {onRest && <Button size="lg" className="self-center rounded-full" onClick={onRest}>休息 1 回合</Button>}
    </div>
  );
}

/** 左側是玩家的心，右側是對手的心。巨人破盾以前用菱形水晶。 */
function Health({ name, left, max, shield = false }: { name?: string; left: number; max: number; shield?: boolean }) {
  const Mark = shield ? Diamond : Heart;
  const label = shield ? `護盾 ${left} 顆` : `剩 ${left} 顆心`;
  return (
    <span
      role="img"
      aria-label={name ? `${name}・${label}` : label}
      className={cn(
        "inline-flex min-h-[clamp(1.9rem,2.9cqw,2.9rem)] items-center gap-0.5 whitespace-nowrap rounded-full border-[clamp(2px,0.3cqw,5px)] bg-card px-[0.9cqw] text-[clamp(0.85rem,1.3cqw,1.5rem)] font-bold max-md:px-2",
        SIDE_BORDER.blue,
        SIDE_COLOR.blue,
      )}
    >
      {name && <span className="mr-1">{name}</span>}
      {Array.from({ length: max }, (_, i) => (
        <Mark
          key={i}
          aria-hidden
          strokeWidth={2.5}
          className={cn(
            "size-4 md:size-[clamp(1.1rem,1.7cqw,1.65rem)]",
            i >= left ? "text-muted-foreground" : shield ? "fill-brand-blue text-brand-blue" : "fill-brand-red text-brand-red",
          )}
        />
      ))}
    </span>
  );
}

function messageOf(run: Run, name: string) {
  const feedback = run.feedback;
  if (!feedback) return "";
  if (!feedback.correct) return `答錯了，${name}反擊！扣一顆心`;
  if (isBoss(run) && run.shield && run.hp > 0) return `擊碎 ${feedback.damage} 塊石甲！`;
  if (run.hp > 0) return `命中！${name}扣 ${feedback.damage} 滴血`;
  if (!isBoss(run)) return `打倒${name}！`;
  return run.shield ? "護盾全碎了！胸口的核心露出來了" : `打倒${name}！`;
}

function nextLabel(run: Run) {
  if (run.hp > 0) return "下一題";
  if (isBoss(run)) return "打核心";
  return run.stage + 1 < run.monsters ? "往前走" : "挑戰 Boss";
}
