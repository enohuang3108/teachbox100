"use client";

import { useEffect, useRef } from "react";
import type { Shot, Side } from "@/lib/cannon/game";
import { revealStage } from "@/components/atoms/Wipe";
import type { Insets } from "@/lib/hooks/useInsets";
import { createCannonEngine } from "./engine";

type Engine = ReturnType<typeof createCannonEngine>;

/**
 * 3D 場景只播放邏輯已經決定的砲彈：shots 多了就照順序發射，變少（重開一局）就把城堡恢復。
 * 畫面畫滿整塊，鏡頭照扣掉 insets 後的那塊框兩座島。
 */
export default function CannonScene({
  shots,
  durability,
  insets,
  onCollapsed,
  onLanded,
  showcase,
}: {
  shots: Shot[];
  durability: number;
  insets: Insets;
  onCollapsed: (side: Side) => void;
  /** 砲彈或強化彈真的打到城堡；沒有 3D 時開砲當下就算打到 */
  onLanded: (shot: Shot) => void;
  /** 設定頁巡禮（tour）、等兩隊準備時繞場（orbit）；null 回到遊戲視角 */
  showcase: "orbit" | "tour" | null;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const played = useRef(0);
  /** 場上的城堡是照多少耐久蓋的 */
  const built = useRef(durability);
  const inset = useRef(insets);
  inset.current = insets;
  const collapsed = useRef(onCollapsed);
  collapsed.current = onCollapsed;
  const landed = useRef(onLanded);
  landed.current = onLanded;

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let instance: Engine;
    try {
      instance = createCannonEngine(element, {
        durability,
        reducedMotion,
        onCollapsed: (index: number) => collapsed.current(index === 0 ? "red" : "blue"),
      });
    } catch {
      // 沒有 WebGL 時不畫場景；題目、耐久與結果照常運作
      revealStage(element);
      return;
    }
    engine.current = instance;
    if (process.env.NODE_ENV !== "production") Object.assign(window, { __cannon: instance });
    played.current = 0;
    built.current = durability;
    const fit = () => instance.resize(element.clientWidth, element.clientHeight, inset.current);
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    revealStage(element);
    return () => {
      observer.disconnect();
      instance.dispose();
      engine.current = null;
    };
    // 耐久換了就整個重建；之後的重開走下面的 reset
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const element = canvas.current;
    if (element) engine.current?.resize(element.clientWidth, element.clientHeight, insets);
  }, [insets]);

  useEffect(() => {
    const current = engine.current;
    if (!current) {
      shots.forEach((shot) => landed.current(shot));
      return;
    }
    // 城堡還完好、耐久也沒變就不重蓋：從設定頁按開始時，運鏡接著走不會跳回起點
    if (shots.length < played.current || durability !== built.current) {
      current.reset(durability);
      built.current = durability;
      played.current = 0;
    }
    for (const shot of shots.slice(played.current)) {
      current.fire(shot.from === "red" ? 0 : 1, shot.damage, shot.strong, shot.power, () => landed.current(shot));
    }
    played.current = shots.length;
  }, [shots, durability]);

  // 放在重開那段後面：reset 會清掉運鏡，這裡再依目前階段開回來
  useEffect(() => {
    engine.current?.showcase(showcase);
  }, [showcase, shots]);

  return (
    <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
  );
}

