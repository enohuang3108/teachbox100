"use client";

import { useEffect, useRef } from "react";
import { revealStage } from "@/components/atoms/Wipe";
import { cn } from "@/lib/utils";
import type { SceneProps } from "./QuestStage";

type Engine = ReturnType<typeof import("./engine").createQuestEngine>;
const loadEngine = () => import("./engine");
// 頁面的 JS 一跑就開始抓 3D，不等 hydrate 完才排隊；白板網路上差約半秒。
// 只在自己這頁：別頁預抓這一頁時，這個模組也會被執行
if (typeof window !== "undefined" && location.pathname === "/quiz/quest") void loadEngine();

/** 浮島的 three.js 版（自己的引擎是 components/quest-lite/QuestLite.tsx） */
export function QuestScene({ view, state, insets, approaching, flat, onArrival, onContact, onFail }: SceneProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const latest = useRef({ insets, state, view, approaching, onContact, onArrival, onFail });
  useEffect(() => {
    latest.current = { insets, state, view, approaching, onContact, onArrival, onFail };
  }, [insets, state, view, approaching, onContact, onArrival, onFail]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let alive = true, observer: ResizeObserver | undefined;
    const fail = () => { if (alive) latest.current.onFail(); revealStage(element); };
    loadEngine().then(({ createQuestEngine }) => {
      if (!alive) return;
      const instance = createQuestEngine(element, {
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onLost: fail,
        onContact: (animated) => { if (alive) latest.current.onContact(animated); },
        onArrival: () => { if (alive) latest.current.onArrival(); },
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
  }, []);

  useEffect(() => {
    const element = canvas.current;
    if (element) engine.current?.resize(element.clientWidth, element.clientHeight, insets);
  }, [insets]);
  useEffect(() => { if (!flat) engine.current?.setState(state); }, [state, flat]);
  useEffect(() => { if (!flat) engine.current?.show(view, approaching); }, [view, approaching, state.stage, flat]);

  return <canvas ref={canvas} aria-hidden className={cn("absolute inset-0 size-full bg-paper-warm", flat && "hidden")} />;
}
