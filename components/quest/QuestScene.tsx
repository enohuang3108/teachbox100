"use client";

import { useEffect, useRef } from "react";
import { revealStage } from "@/components/atoms/Wipe";
import type { Insets } from "@/lib/hooks/useInsets";
import type { Mode, Side } from "@/lib/quest/game";
import { createQuestEngine } from "./engine";

type Engine = ReturnType<typeof createQuestEngine>;
export type Foes = Record<Side, { index: number; hp: number }>;
/** 某一隊剛答對（correct）或答錯；n 每次加一，同一隊連續答也會重播 */
export type Strike = { side: Side; correct: boolean; n: number };

/**
 * 3D 場景只播放邏輯已經決定的事：foes 是每隊打倒幾隻，strike 是誰剛答。
 * 畫面畫滿整塊，鏡頭照扣掉 insets 後的那塊框。
 */
export default function QuestScene({
  mode,
  monsters,
  foes,
  strike,
  view,
  insets,
  tags,
  onFail,
}: {
  mode: Mode;
  monsters: number;
  foes: Foes;
  strike: Strike | null;
  view: "tour" | "game";
  insets: Insets;
  /** 血條名牌，跟著當前怪物的頭走 */
  tags: Partial<Record<Side, HTMLElement | null>>;
  /** 沒有 WebGL，或顯示卡中途收走 */
  onFail: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const latest = useRef({ insets, onFail });
  latest.current = { insets, onFail };

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let instance: Engine;
    try {
      instance = createQuestEngine(element, {
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onLost: () => latest.current.onFail(),
      });
    } catch {
      latest.current.onFail();
      return;
    }
    engine.current = instance;
    const fit = () => instance.resize(element.clientWidth, element.clientHeight, latest.current.insets);
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    revealStage(element);
    return () => {
      observer.disconnect();
      instance.dispose();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    const element = canvas.current;
    if (element) engine.current?.resize(element.clientWidth, element.clientHeight, insets);
  }, [insets]);
  useEffect(() => engine.current?.layout(mode, monsters), [mode, monsters]);
  // 先播打中或反擊，再更新打倒數：打倒的那一下要打在原本那隻身上
  useEffect(() => {
    if (!strike) return;
    if (strike.correct) engine.current?.hit(strike.side);
    else engine.current?.miss(strike.side);
  }, [strike]);
  const { red, blue } = foes;
  useEffect(
    () => engine.current?.set({ red, blue }),
    // 物件每次 render 都是新的，只看數字
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [red.index, red.hp, blue.index, blue.hp, mode, monsters],
  );
  useEffect(() => engine.current?.show(view), [view]);
  useEffect(() => {
    const now = engine.current;
    if (!now) return;
    const sides = Object.keys(tags) as Side[];
    sides.forEach((side) => now.tag(side, tags[side] ?? null));
    return () => sides.forEach((side) => now.tag(side, null));
  }, [tags]);

  return <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />;
}
