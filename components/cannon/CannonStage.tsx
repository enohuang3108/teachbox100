"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  SIDE_BORDER,
  SIDE_COLOR,
  TeamMessage,
  TeamQuestion,
  TeamQuestionCard,
  TeamReady,
} from "@/components/organisms/TeamQuestionCard";
import { QuestResult } from "@/components/organisms/QuestResult";
import { heartsOf, optionsOf, STRONG_STREAK, type Power, type Shot, type Side } from "@/lib/cannon/game";
import { useInsets, useLaneInset } from "@/lib/hooks/useInsets";
import { cn } from "@/lib/utils";
import { Flame, Heart, Zap } from "lucide-react";
import type { CannonGame } from "./useCannonGame";

// three.js 只在瀏覽器跑；不能進 SSR，否則 build 會在別的頁面噴錯
const loadScene = () => import("./CannonScene");
// 頁面的 JS 一跑就開始抓 3D，不等 hydrate 完才排隊；白板網路上差約半秒。
// 只在自己這頁：別頁預抓這一頁時，這個模組也會被執行
if (typeof window !== "undefined" && location.pathname === "/quiz/cannon") void loadScene();
const CannonScene = dynamic(loadScene, { ssr: false });
// 實驗：自己的引擎（/quiz/cannon-lite）
const LiteScene = dynamic(() => import("@/components/cannon-lite/LiteScene"), { ssr: false });

export function CannonStage({
  game,
  started,
  names,
  sound,
  onLanded,
  onSettings,
  lite = false,
}: {
  game: CannonGame;
  /** 實驗：3D 改用自己的引擎（components/cannon-lite/） */
  lite?: boolean;
  /** 還在設定頁時只有場景與運鏡；按開始後題目框才升上來 */
  started: boolean;
  names: [string, string];
  sound: boolean;
  /** 砲彈或強化彈真的打到城堡 */
  onLanded: (shot: Shot) => void;
  onSettings: () => void;
}) {
  const { state } = game;
  const nameOf = (side: Side) => (side === "red" ? names[0] || "紅隊" : names[1] || "藍隊");
  const [lanes, laneInset] = useLaneInset();
  const [frame, insets] = useInsets();
  const collapse = useCollapse(game);
  const shown = useLandedDurability(game);

  return (
    <div
      data-cannon-board
      // 場景鋪滿整個螢幕，圓鈕浮在上面；手機的設定頁只有設定卡，場景先藏著準備
      className={cn(
        "@container relative flex w-full flex-col overflow-hidden md:h-svh md:min-h-[32rem]",
        !started && "max-md:hidden",
      )}
    >
      <section aria-label="兩隊的城堡" className="relative h-[28rem] shrink-0 md:absolute md:inset-0 md:h-auto">
        {lite ? (
          <LiteScene
            shots={state.shots}
            durability={state.rules.durability}
            insets={insets}
            onCollapsed={collapse.done}
            onLanded={(shot) => {
              shown.land(shot);
              onLanded(shot);
            }}
            showcase={!started ? "tour" : state.phase === "ready" ? "orbit" : null}
          />
        ) : (
        <CannonScene
          shots={state.shots}
          durability={state.rules.durability}
          insets={insets}
          onCollapsed={collapse.done}
          onLanded={(shot) => {
            shown.land(shot);
            onLanded(shot);
          }}
          showcase={!started ? "tour" : state.phase === "ready" ? "orbit" : null}
        />
        )}
        {/* 鏡頭照這一塊框兩座島：設定頁讓出頂列與設定卡，遊玩時讓出圓鈕與題目框 */}
        <div
          ref={frame}
          className={cn(
            "absolute inset-0 z-[2] grid place-items-center",
            started
              ? "top-[calc(env(safe-area-inset-top)+4rem)] md:inset-x-16 md:top-3"
              : "md:top-20 md:right-[calc(var(--setup-w)+0.75rem)] md:bottom-44",
          )}
          style={started ? { bottom: laneInset } : undefined}
        >
          {started &&
            (state.phase === "countdown" && state.countdown !== null ? (
              <p
                key={state.countdown}
                aria-live="assertive"
                className="territory-count rounded-3xl bg-paper/80 px-[3cqw] font-display text-[clamp(4rem,11cqw,11rem)] leading-none font-extrabold text-ink"
              >
                {state.countdown}
              </p>
            ) : state.phase === "ready" ? (
              <p className="animate-in fade-in-0 fill-mode-both rounded-3xl bg-paper/80 px-[3cqw] py-[1cqw] font-display text-[clamp(2.5rem,7cqw,7rem)] leading-none font-extrabold text-ink delay-300 duration-300">
                READY?
              </p>
            ) : null)}
        </div>
      </section>

      <div
        ref={lanes}
        className={cn(
          "relative grid gap-3 p-3 transition-[translate,opacity,visibility] delay-150 duration-(--duration-slow) ease-out md:absolute md:inset-x-0 md:bottom-0 md:h-[min(25cqw,44%)] md:grid-cols-2 md:gap-[1.4cqw] md:p-[1.4cqw]",
          !started && "invisible translate-y-1/3 opacity-0 motion-reduce:translate-y-0",
        )}
      >
        <QuestionLane side="red" name={nameOf("red")} game={game} durability={shown.red} />
        <QuestionLane side="blue" name={nameOf("blue")} game={game} durability={shown.blue} />
      </div>

      {state.phase === "over" && state.result && collapse.settled && (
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
 * 規則在答對當下就扣了耐久，但畫面上的愛心要等砲彈或強化彈真的打到才扣。
 * 記住哪幾發已經打到（用 Shot 物件本身，重開一局的新砲彈不會跟舊的混在一起）。
 */
function useLandedDurability(game: CannonGame) {
  const { shots, rules } = game.state;
  const [landed, setLanded] = useState<ReadonlySet<Shot>>(new Set());
  const lost = (side: Side) =>
    shots.reduce((sum, shot) => (shot.from !== side && landed.has(shot) ? sum + shot.damage : sum), 0);
  return {
    red: Math.max(game.state.durability.red, rules.durability - lost("red")),
    blue: Math.max(game.state.durability.blue, rules.durability - lost("blue")),
    land: useCallback((shot: Shot) => setLanded((current) => new Set(current).add(shot)), []),
  };
}

/**
 * 城堡被打光時邏輯立刻結束，但結果畫面要等崩塌演出播完。
 * 沒有最後一發（題目用完、老師結束）就直接顯示。
 */
function useCollapse(game: CannonGame) {
  const final = game.state.shots.find((shot) => shot.final);
  const [collapsedId, setCollapsedId] = useState<number | null>(null);
  const finalId = final?.id ?? null;
  // 保險：3D 沒畫出來（沒有 WebGL）時也不能卡住
  useEffect(() => {
    if (finalId === null) return;
    const timeout = window.setTimeout(() => setCollapsedId(finalId), 14000);
    return () => window.clearTimeout(timeout);
  }, [finalId]);
  return {
    settled: finalId === null || collapsedId === finalId,
    done: () => setCollapsedId(finalId),
  };
}

function Durability({ left, total, label, side }: { left: number; total: number; label: string; side: Side }) {
  // 耐久選項都剛好排成整數顆、每顆等分，被打一下就少一樣大的一塊
  const { hearts, per } = heartsOf(total);
  return (
    <div role="img" aria-label={`${label} ${left} / ${total}`} className={cn("flex gap-[0.2cqw]", SIDE_COLOR[side])}>
      {Array.from({ length: hearts }, (_, i) => {
        const pieces = Math.min(per, Math.max(0, left - i * per));
        return (
          <span key={i} aria-hidden className="relative size-[clamp(1.1rem,1.8cqw,1.9rem)]">
            <Heart strokeWidth={2.5} className="absolute inset-0 size-full fill-transparent opacity-40" />
            {/* 從正上方順時針切；整顆不套遮罩，否則 0° 接縫會在正上方留一條白線 */}
            {pieces > 0 && (
              <Heart
                strokeWidth={2.5}
                className="absolute inset-0 size-full fill-current"
                style={pieces < per ? { maskImage: `conic-gradient(#000 ${(pieces / per) * 360}deg, transparent 0)` } : undefined}
              />
            )}
          </span>
        );
      })}
    </div>
  );
}

function QuestionLane({ side, name, game, durability }: { side: Side; name: string; game: CannonGame; durability: number }) {
  const { state } = game;
  const lane = state.lanes[side];
  const question = lane.current;
  const power = state.shots.findLast((shot) => shot.from === side)?.power;
  // 有人放強化彈時，兩隊題目框都收起來讓出畫面，演完才回來
  const silenced = !!state.casting;

  return (
    <TeamQuestionCard
      side={side}
      name={name}
      data-cannon-lane={side}
      data-silenced={silenced || undefined}
      inert={silenced}
      className={cn(
        "shadow-[0_0.6cqw_1.6cqw_rgb(0_0_0/0.22)] transition-[opacity,translate] duration-hover ease-out",
        silenced && "pointer-events-none translate-y-4 opacity-0",
      )}
      badge={
        <span className={cn("rounded-full border-[clamp(2px,0.3cqw,5px)] bg-card px-[0.8cqw] py-[0.35cqw]", SIDE_BORDER[side])}>
          <Durability left={durability} total={state.rules.durability} label={`${name}城堡耐久`} side={side} />
        </span>
      }
      aside={state.phase === "quiz" && <Streak count={lane.streak} power={lane.power} side={side} name={name} />}
    >
      {/* 倒數時框裡維持「準備好了 ✓」，不換字；大家看中央的倒數數字就好 */}
      {state.phase === "ready" || state.phase === "countdown" ? (
        <TeamReady name={name} ready={state.phase === "countdown" || state.ready[side]} onReady={() => game.markReady(side)} />
      ) : lane.exhausted ? (
        <TeamMessage title="題目已答完" body="等待另一隊完成題庫。" />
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
          message={lane.feedback?.correct ? (power ? POWER[power].shout : "開砲！") : `砲台卡住了，${lane.cooldown} 秒後換題`}
          onAnswer={(option) => game.answer(side, option)}
        />
      )}
    </TeamQuestionCard>
  );
}

/** 強化彈兩種樣子，威力一樣 */
const POWER = {
  meteor: { Icon: Flame, name: "火隕石", shout: "火隕石墜落！" },
  lightning: { Icon: Zap, name: "閃電", shout: "閃電劈下！" },
} as const;

/** 三個隊色外框的火焰或閃電圖示（下一發強化彈的樣子），答對一題就填滿一個 */
function Streak({ count, power, side, name }: { count: number; power: Power; side: Side; name: string }) {
  const charged = count === STRONG_STREAK - 1;
  const { Icon } = POWER[power];
  return (
    <span
      role="img"
      aria-label={charged ? `${name}再答對一題就是${POWER[power].name}` : `${name}連對 ${count} 題`}
      className={cn("relative flex items-center gap-[0.5cqw] rounded-full border-[clamp(2px,0.3cqw,5px)] bg-card px-[0.9cqw] py-[0.3cqw]", SIDE_BORDER[side])}
    >
      {charged && <ChargeAura />}
      {Array.from({ length: STRONG_STREAK }, (_, i) => (
        <Icon
          key={i}
          aria-hidden
          strokeWidth={2.5}
          className={cn("size-[clamp(1rem,1.5cqw,1.6rem)]", SIDE_COLOR[side], i < count ? "fill-current" : "fill-transparent")}
        />
      ))}
      {charged && (
        <span className={cn("text-[clamp(0.8rem,1.1cqw,1.2rem)] font-bold whitespace-nowrap", SIDE_COLOR[side])}>下一發{POWER[power].name}！</span>
      )}
    </span>
  );
}

/**
 * 集滿兩格時的電流（火隕石、閃電都一樣）：一條手繪感、粗細不一的彎曲線沿著路徑溜過框，
 * 頭長出去、尾巴跟著收掉；一陣溜 1–3 條就停一下。減少動態效果時不出現。
 * 粗細會變，SVG 的 stroke 做不到，所以每幀把可見的那段算成一條填色的帶子。
 */
function ChargeAura() {
  const box = useRef<SVGSVGElement>(null);
  const size = useHostSize(box);
  const w = size?.[0] ?? 0, h = size?.[1] ?? 0;
  useEffect(() => {
    const line = box.current?.querySelector("path");
    if (!w || !line || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0, frame = 0, left = 0;
    const idle = () => {
      left = 1 + Math.floor(Math.random() * 3);
      timer = window.setTimeout(next, rand(600, 1600));
    };
    const next = () => {
      if (left-- <= 0) return idle();
      const streak = makeStreak(w, h), seg = rand(0.35, 0.6), duration = rand(750, 1050);
      let start = 0;
      const step = (now: number) => {
        start ||= now;
        const p = Math.min(1, (now - start) / duration);
        const eased = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2;
        // 可見的那段從起點外滑到終點外
        const head = eased * (1 + seg), tail = head - seg;
        line.setAttribute("d", ribbon(streak, tail, head));
        if (p < 1) frame = requestAnimationFrame(step);
        else next();
      };
      frame = requestAnimationFrame(step);
    };
    idle();
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [w, h]);
  return (
    <svg ref={box} aria-hidden className="pointer-events-none absolute overflow-visible" style={auraBox(size)}>
      <path transform={`translate(${AURA_MARGIN} ${AURA_MARGIN})`} className="fill-brand-yellow" />
    </svg>
  );
}

/** 量外框大小；clientLeft 是外框粗細，絕對定位從外框內側算起，要再往外推一個框 */
function useHostSize(ref: React.RefObject<SVGSVGElement | null>) {
  const [size, setSize] = useState<[number, number, number] | null>(null);
  useEffect(() => {
    const host = ref.current?.parentElement;
    if (!host) return;
    const fit = () => setSize([host.offsetWidth, host.offsetHeight, host.clientLeft]);
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(host);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

const AURA_MARGIN = 24;
const auraBox = (size: [number, number, number] | null) =>
  size
    ? { left: -AURA_MARGIN - size[2], top: -AURA_MARGIN - size[2], width: size[0] + AURA_MARGIN * 2, height: size[1] + AURA_MARGIN * 2 }
    : undefined;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pt = ([x, y]: number[]) => `${x.toFixed(1)} ${y.toFixed(1)}`;

type Streak = { points: number[][]; at: number[]; widths: number[] };

/**
 * 一條橫著溜過框的電流（往左或往右）：7–10 個點、上下慢慢飄，偶爾急轉彎，用 Catmull-Rom 連成順的曲線再密密取樣。
 * 每個取樣點記住走到全長的幾成（at）和那裡的粗細：兩道低頻的波疊起來，粗細沿線慢慢鼓起又收細，粗處約 7px、細處約 2px。
 */
function makeStreak(w: number, h: number): Streak {
  let x = rand(-0.05, 0.45) * w, y = rand(0.1, 0.9) * h, vy = rand(-1, 1);
  const points = [[x, y]];
  const n = 6 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) {
    const hook = i > 1 && i < n - 1 && Math.random() < 0.18;
    // 急轉彎只往前一小步、上下方向翻過來；不往回走，線才不會疊成折角
    x += (hook ? 0.35 : 1) * rand(0.06, 0.13) * w;
    vy = hook ? -Math.sign(vy || 1) : Math.max(-1, Math.min(1, vy + rand(-0.9, 0.9)));
    // 在框的高度裡飄，貼著框身走
    y = Math.max(0.05 * h, Math.min(0.95 * h, y + vy * 0.35 * h));
    points.push([x, y]);
  }
  // 一半往右溜、一半往左溜
  if (Math.random() < 0.5) points.forEach((point) => (point[0] = w - point[0]));
  const samples = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    for (let s = 1; s <= 12; s++) {
      const t = s / 12, u = 1 - t;
      const k = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3];
      samples.push([0, 1].map((j) => k[0] * p1[j] + k[1] * c1[j] + k[2] * c2[j] + k[3] * p2[j]));
    }
  }
  const lengths = [0];
  for (let i = 1; i < samples.length; i++) lengths.push(lengths[i - 1] + Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]));
  const total = lengths.at(-1) || 1;
  const at = lengths.map((l) => l / total);
  const [f1, f2, a1, a2] = [rand(0.8, 1.6), rand(2, 3.2), rand(0, 7), rand(0, 7)];
  // 0–1 之間、沒有截斷，粗細變化才是順的
  const wave = (t: number) => 0.5 + 0.33 * Math.sin(f1 * 6.28 * t + a1) + 0.17 * Math.sin(f2 * 6.28 * t + a2);
  // 整條線的兩頭也收細，滑到盡頭時才不會是方的切口
  const ends = (t: number) => Math.min(1, t / 0.1, (1 - t) / 0.1) ** 0.6;
  return { points: samples, at, widths: at.map((t) => (2 + 5 * wave(t)) * (0.25 + 0.75 * ends(t))) };
}

/** 取 tail–head 這段做成帶子：沿法線往兩側各推半個粗細，兩頭再收細一點 */
function ribbon({ points, at, widths }: Streak, tail: number, head: number) {
  const left: number[][] = [], right: number[][] = [];
  for (let i = 0; i < points.length; i++) {
    if (at[i] < tail || at[i] > head) continue;
    const u = (at[i] - tail) / (head - tail);
    const half = (widths[i] * (0.3 + 0.7 * Math.sin(Math.PI * u) ** 0.6)) / 2;
    // 法線看前後各兩個點，轉彎處的邊才不會折
    const a = points[Math.max(0, i - 2)], b = points[Math.min(points.length - 1, i + 2)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
    left.push([points[i][0] + nx * half, points[i][1] + ny * half]);
    right.push([points[i][0] - nx * half, points[i][1] - ny * half]);
  }
  if (left.length < 2) return "";
  return `M${[...left, ...right.reverse()].map(pt).join("L")}Z`;
}
