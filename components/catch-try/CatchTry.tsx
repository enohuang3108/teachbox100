"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { createWorld } from "@/components/practice/engine";
import { shuffleQuestions } from "@/lib/questions/deck";
import type { Question } from "@/lib/questions/types";
import { cn } from "@/lib/utils";
import { useCallback, useEffect, useRef, useState } from "react";
import { IMPACT, LANE_COLORS, catchPlace } from "./places";
import { BANKS } from "./questions";

type Kind = "fruit" | "float" | "gates";
const KINDS: { key: Kind; title: string; hint: string }[] = [
  { key: "fruit", title: "A 果園接果子", hint: "果子落下前，跑到正確答案下面" },
  { key: "float", title: "B 水上站浮台", hint: "時間到，站錯的浮台會沉下去" },
  { key: "gates", title: "C 賽跑衝門", hint: "先站好跑道，時間到就往前衝" },
];
const SPEEDS = [{ key: "10", title: "慢" }, { key: "7", title: "普通" }, { key: "4", title: "快" }];
const TEAMS = [
  { name: "紅隊", solid: "bg-[#c8432a] text-paper", edge: "border-[#c8432a]" },
  { name: "藍隊", solid: "bg-[#2f6aa8] text-paper", edge: "border-[#2f6aa8]" },
];
const COUNT = 10, REVEAL = 2600;
const PRESS = "transition-transform duration-press ease-out active:scale-[0.97]";
const optionsOf = (q: Question) => (q.type === "boolean" ? ["是", "否"] : (q.options ?? []));

interface Setup { kind: Kind; pk: boolean; bank: string; speed: string }
interface Round { questions: Question[]; orders: string[][][] }

const play = (name: string) => void new Audio(`/sounds/${name}.mp3`).play().catch(() => {});

/** 題目裡的缺字（○、＿＿、（　）、「O年快樂」的 O）畫成空格 */
function Prompt({ text }: { text: string }) {
  const parts = text.split(/(（[\s　]*）|[○□]|[_＿]+|(?<![A-Za-z])O(?=[一-鿿]))/);
  return parts.map((part, i) =>
    i % 2 ? <span key={i} aria-label="空格" className="mx-[0.1em] inline-block size-[1.05em] rounded-[0.22em] border-[0.08em] border-dashed border-danger align-[-0.18em]" /> : part,
  );
}

function Pills<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { key: T; title: string }[]; onChange: (key: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="space-y-2">
      <p className="text-sm font-semibold text-ink">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o.key} type="button" role="radio" aria-checked={value === o.key} onClick={() => onChange(o.key)}
            className={cn("min-h-11 rounded-full border px-4 text-sm font-semibold", PRESS, value === o.key ? "border-ink bg-ink text-paper" : "border-border bg-card text-ink")}>
            {o.title}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function CatchTry() {
  const [setup, setSetup] = useState<Setup>({ kind: "fruit", pk: true, bank: "mix", speed: "7" });
  const [round, setRound] = useState<Round | null>(null);
  const [index, setIndex] = useState(0);
  const [picks, setPicks] = useState<number[]>([-1, -1]);
  const [score, setScore] = useState([0, 0]);
  const [revealed, setRevealed] = useState(false);
  const [locked, setLocked] = useState(false);
  const [failed, setFailed] = useState(false);
  const { kind, pk } = setup;
  const over = round !== null && index >= round.questions.length;
  const question = round && !over ? round.questions[index] : null;
  const orders = round && !over ? round.orders[index] : null;

  const host = useRef<HTMLDivElement>(null), top = useRef<HTMLDivElement>(null), bottom = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null);
  const world = useRef<ReturnType<typeof createWorld> | null>(null);
  const pickRef = useRef(picks);
  pickRef.current = picks;

  // 換呈現或人數就重蓋一個場景
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const canvas = document.createElement("canvas");
    canvas.className = "block size-full";
    try {
      world.current = createWorld(canvas, { place: catchPlace(kind, pk) as never, theme: "summer", still: false, onSpots: () => {}, onLost: () => setFailed(true) });
    } catch {
      setFailed(true);
      return;
    }
    element.append(canvas);
    const engine = world.current;
    engine.show("play");
    const sample = ["心", "新", "辛", "欣"];
    engine.call("ask", [pk ? [sample, sample] : [sample]]);
    const fit = () => engine.resize(element.clientWidth, element.clientHeight, { top: (top.current?.offsetHeight ?? 0) + 8, right: 0, bottom: bottom.current?.offsetHeight ?? 0, left: 0 });
    fit();
    const observer = new ResizeObserver(fit);
    for (const o of [element, top.current, bottom.current]) if (o) observer.observe(o);
    return () => { observer.disconnect(); engine.dispose(); canvas.remove(); world.current = null; };
  }, [kind, pk]);

  // 一題：倒數到落地，公布，再換下一題
  useEffect(() => {
    if (!question || !orders) return;
    setPicks([-1, -1]); pickRef.current = [-1, -1]; setRevealed(false); setLocked(false);
    world.current?.call("ask", [orders]);
    // 字多的題目多給一點時間讀
    const seconds = Number(setup.speed) + Math.min(6, (question.text.length + orders[0].join("").length) * 0.07);
    let k = 0, last = performance.now(), raf = 0, timer = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      // 兩隊都選好就加快，不用乾等
      const ready = orders.every((_, s) => pickRef.current[s] >= 0);
      k = Math.min(1, k + (dt / seconds) * (ready && k > 0.15 ? 3 : 1));
      world.current?.call("progress", [k]);
      if (bar.current) bar.current.style.transform = `scaleX(${1 - k})`;
      if (k < 1) { raf = requestAnimationFrame(frame); return; }
      const now2 = pickRef.current, answers = orders.map((o) => o.indexOf(question.answer));
      const good = answers.map((a, s) => a === now2[s]);
      world.current?.call("reveal", [answers, now2.slice(0, orders.length)]);
      setLocked(true);
      // 撞到門、掉進水裡的那一刻才公布，跟畫面同時
      timer = window.setTimeout(() => {
        setRevealed(true);
        setScore((v) => v.map((n, s) => n + (good[s] ? 1 : 0)));
        play(good.some(Boolean) ? "scoreboard-plus" : "scoreboard-minus");
        timer = window.setTimeout(() => setIndex((i) => i + 1), REVEAL);
      }, IMPACT[kind] * 1000);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); clearTimeout(timer); };
  }, [question, orders, setup.speed, kind]);

  useEffect(() => { if (over) play("territory-victory"); }, [over]);

  const pick = useCallback((side: number, lane: number) => {
    if (!orders || locked || !orders[side] || lane >= orders[side].length || pickRef.current[side] === lane) return;
    world.current?.call("move", [side, lane, orders[side].length]);
    setPicks((v) => v.map((p, s) => (s === side ? lane : p)));
  }, [orders, locked]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const lane = "1234".indexOf(e.key), other = "7890".indexOf(e.key);
      if (lane >= 0) pick(0, lane);
      else if (other >= 0) pick(1, other);
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [pick]);

  async function start(next: Partial<Setup> = {}) {
    const s = { ...setup, ...next }, bank = BANKS.find((b) => b.key === s.bank) ?? BANKS[0];
    const all = (await bank.load()).filter((q) => optionsOf(q).length >= 2);
    const questions = (bank.ordered ? all : shuffleQuestions(all)).slice(0, COUNT);
    setSetup(s); setScore([0, 0]); setIndex(0);
    setRound({ questions, orders: questions.map((q) => (s.pk ? [0, 1] : [0]).map(() => (q.type === "boolean" ? optionsOf(q) : shuffleQuestions(optionsOf(q))))) });
  }

  const longest = orders ? Math.max(...orders[0].map((o) => o.length)) : 0;
  return (
    <div className="@container fixed inset-0 z-(--z-modal) overflow-hidden bg-paper text-ink">
      <div ref={host} aria-hidden className="absolute inset-0" />
      {failed && <p className="absolute inset-x-0 top-1/2 text-center">這台裝置畫不出 3D，請換一台試試。</p>}

      <div ref={top} className="absolute inset-x-0 top-0 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-6">
        {question && (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className={cn("rounded-xl px-3 py-1 text-lg font-black md:text-2xl", TEAMS[0].solid)}>{pk ? "紅隊" : "答對"} {score[0]}</span>
              <span className="flex items-center gap-2">
                <span className="rounded-full bg-card px-3 py-1 text-sm font-bold">{index + 1} / {round?.questions.length}</span>
                <button type="button" onClick={() => setRound(null)} className={cn("min-h-10 rounded-full border border-border bg-card px-4 text-sm font-bold", PRESS)}>離開</button>
              </span>
              {pk ? <span className={cn("rounded-xl px-3 py-1 text-lg font-black md:text-2xl", TEAMS[1].solid)}>藍隊 {score[1]}</span> : <span className="w-20" />}
            </div>
            <div className="mx-auto mt-2 w-fit max-w-[min(100%,64rem)] overflow-hidden rounded-2xl border-4 border-ink bg-card">
              <p data-question className={cn("px-5 py-2 text-center leading-snug font-black text-balance", question.text.length <= 8 ? "text-4xl md:text-6xl" : question.text.length <= 24 ? "text-xl md:text-4xl" : "text-lg md:text-3xl")}>
                <Prompt text={question.text} />
              </p>
              <div className="h-2 bg-muted"><div ref={bar} className="h-full origin-left bg-primary" /></div>
            </div>
          </>
        )}
      </div>

      <div ref={bottom} className={cn("absolute inset-x-0 bottom-0 grid gap-4 px-3 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] md:gap-10 md:px-10", pk ? "grid-cols-2" : "mx-auto max-w-4xl")}>
        {question && orders?.map((options, s) => {
          const two = options.length > 2 && (pk || longest > 4);
          return (
            <div key={s} role="group" aria-label={pk ? `${TEAMS[s].name}的答案` : "答案"} className={cn("grid gap-2 md:gap-3", two ? "grid-cols-2 landscape:md:grid-cols-[repeat(var(--n),minmax(0,1fr))]" : "grid-cols-[repeat(var(--n),minmax(0,1fr))]")} style={{ "--n": options.length } as React.CSSProperties}>
              {options.map((option, i) => {
                const on = picks[s] === i, right = revealed && option === question.answer, wrong = revealed && on && !right;
                return (
                  <button key={option} type="button" aria-pressed={on} disabled={locked} onPointerDown={() => pick(s, i)} onClick={() => pick(s, i)}
                    className={cn("relative min-h-16 touch-manipulation rounded-2xl border-4 border-b-8 px-1.5 py-1 font-black break-words md:min-h-24", PRESS,
                      longest <= 2 ? "text-3xl md:text-5xl" : longest <= 6 ? "text-lg md:text-3xl" : "text-sm leading-snug md:text-xl",
                      right ? "border-success bg-success text-paper" : wrong ? "border-danger bg-danger-soft text-danger-ink" : on ? cn(TEAMS[s].solid, TEAMS[s].edge) : cn("bg-card text-ink", TEAMS[s].edge))}>
                    <span aria-hidden className="absolute top-1.5 left-1.5 size-2.5 rounded-full ring-2 ring-card md:size-3.5" style={{ background: LANE_COLORS[i] }} />
                    {option}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {(!round || over) && (
        <div className="absolute inset-0 grid place-items-center overflow-y-auto p-4">
          <div className="w-full max-w-lg space-y-5 rounded-3xl bg-card p-5 shadow-xl md:p-7">
            {over ? (
              <div className="text-center">
                <p className="text-h2">{pk ? (score[0] === score[1] ? "平手！" : `${score[0] > score[1] ? "紅隊" : "藍隊"}獲勝！`) : `答對 ${score[0]} 題！`}</p>
                <p className="mt-1 text-muted-foreground">{pk ? `紅隊 ${score[0]} 分，藍隊 ${score[1]} 分` : `一共 ${round?.questions.length} 題`}</p>
              </div>
            ) : <h1 className="text-h2">接答案（試玩）</h1>}
            <div className="space-y-2">
              <Pills label="呈現方式" value={kind} options={KINDS} onChange={(v) => { setRound(null); setSetup((x) => ({ ...x, kind: v })); }} />
              <p className="text-caption text-muted-foreground">{KINDS.find((x) => x.key === kind)?.hint}</p>
            </div>
            <Pills label="人數" value={pk ? "pk" : "solo"} options={[{ key: "solo", title: "一組玩" }, { key: "pk", title: "兩組 PK" }]} onChange={(v) => { setRound(null); setSetup((x) => ({ ...x, pk: v === "pk" })); }} />
            <Pills label="題庫" value={setup.bank} options={BANKS} onChange={(bank) => setSetup((x) => ({ ...x, bank }))} />
            <Pills label="速度" value={setup.speed} options={SPEEDS} onChange={(speed) => setSetup((x) => ({ ...x, speed }))} />
            <Button className="h-14 w-full rounded-full text-lg font-bold" onClick={() => void start()}>{over ? "再玩一次" : "開始"}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
