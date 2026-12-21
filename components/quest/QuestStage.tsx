"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { revealStage } from "@/components/atoms/Wipe";
import type { Insets } from "@/lib/hooks/useInsets";
import type { Feedback, Weapon } from "@/lib/quest/game";
import { cn } from "@/lib/utils";
import { foeName } from "./foes";

type Engine = ReturnType<typeof import("./engine").createQuestEngine>;
const loadEngine = () => import("./engine");
// 頁面的 JS 一跑就開始抓 3D，不等 hydrate 完才排隊；白板網路上差約半秒。
// 只在自己這頁：別頁預抓這一頁時，這個模組也會被執行
if (typeof window !== "undefined" && location.pathname.startsWith("/quiz/quest")) void loadEngine();

/** 浮島上看得到的一切：走到第幾隻、眼前這隻剩幾滴、這一題的回饋、輸贏 */
export interface QuestView {
  monsters: number;
  stage: number;
  hp: number;
  shield: boolean;
  weapon: Weapon | null;
  feedback: Feedback | null;
  result: "win" | "lose" | null;
}

/** 3D 浮島；沒有 WebGL 時只留怪物名字與血量 */
export function QuestStage({
  view,
  state,
  insets,
  approaching,
  onApproach,
  onContact,
  className,
}: {
  view: "tour" | "ready" | "game";
  state: QuestView;
  insets: Insets;
  approaching: boolean;
  onApproach: (active: boolean) => void;
  onContact: (animated: boolean) => void;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const [flat, setFlat] = useState(false);
  const latest = useRef({ insets, state, view, approaching, onContact });
  useEffect(() => {
    latest.current = { insets, state, view, approaching, onContact };
  }, [insets, state, view, approaching, onContact]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let alive = true, observer: ResizeObserver | undefined;
    const fail = () => { if (alive) { setFlat(true); onApproach(false); } revealStage(element); };
    loadEngine().then(({ createQuestEngine }) => {
      if (!alive) return;
      const instance = createQuestEngine(element, {
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onLost: fail,
        onContact: (animated) => { if (alive) latest.current.onContact(animated); },
        onArrival: () => { if (alive) onApproach(false); },
      });
      engine.current = instance;
      instance.setState(latest.current.state);
      instance.show(latest.current.view, latest.current.approaching);
      const fit = () => instance.resize(element.clientWidth, element.clientHeight, latest.current.insets);
      fit();
      observer = new ResizeObserver(fit);
      observer.observe(element);
      revealStage(element);
    }).catch(fail);
    return () => {
      alive = false;
      observer?.disconnect();
      engine.current?.dispose();
      engine.current = null;
    };
  }, [onApproach]);

  useEffect(() => {
    const element = canvas.current;
    if (element) engine.current?.resize(element.clientWidth, element.clientHeight, insets);
  }, [insets]);
  useEffect(() => {
    if (flat) latest.current.onContact(false);
    else engine.current?.setState(state);
  }, [state, flat]);
  useEffect(() => {
    if (flat) { if (approaching) onApproach(false); return; }
    engine.current?.show(view, approaching);
  }, [view, approaching, state.stage, flat, onApproach]);

  return (
    <div className={cn("absolute inset-0", className)}>
      <canvas ref={canvas} aria-hidden className={cn("absolute inset-0 size-full bg-paper-warm", flat && "hidden")} />
      {flat && view !== "game" && (
        <div className={cn(
          "absolute inset-x-0 inset-y-20",
          view === "tour" ? "right-(--setup-w) hidden md:block" : "md:bottom-[23%]",
        )}>
          <Image src="/images/quest-valley.webp" alt="" fill unoptimized className="object-contain" />
        </div>
      )}
      {flat && view === "game" && !state.result && (
        <div className="absolute inset-x-0 top-24 flex flex-col items-center gap-2">
          <p className="text-h2 text-ink">{foeName(state.stage, state.monsters)}</p>
        </div>
      )}
    </div>
  );
}
