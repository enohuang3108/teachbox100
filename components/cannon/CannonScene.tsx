"use client";

import { useEffect, useRef } from "react";
import type { Shot, Side } from "@/lib/cannon/game";
import { createCannonEngine } from "./engine";

type Engine = ReturnType<typeof createCannonEngine>;

/**
 * 3D 場景只播放邏輯已經決定的砲彈：shots 多了就照順序發射，變少（重開一局）就把城堡恢復。
 * bottomInset 是下方題目框蓋住的高度（px），兩個視角畫在它上面那一塊。
 */
export default function CannonScene({
  shots,
  durability,
  bottomInset,
  onCollapsed,
  onLanded,
  showcase,
}: {
  shots: Shot[];
  durability: number;
  bottomInset: number;
  onCollapsed: (side: Side) => void;
  /** 砲彈或強化彈真的打到城堡；沒有 3D 時開砲當下就算打到 */
  onLanded: (shot: Shot) => void;
  /** 等兩隊準備時播展示運鏡，關掉就回到原本視角 */
  showcase: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const played = useRef(0);
  const inset = useRef(bottomInset);
  inset.current = bottomInset;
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
      return;
    }
    engine.current = instance;
    played.current = 0;
    const fit = () => instance.resize(element.clientWidth, element.clientHeight, inset.current);
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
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
    engine.current?.resize(element?.clientWidth ?? 0, element?.clientHeight ?? 0, bottomInset);
  }, [bottomInset]);

  useEffect(() => {
    const current = engine.current;
    if (!current) {
      shots.forEach((shot) => landed.current(shot));
      return;
    }
    if (shots.length < played.current || (shots.length === 0 && played.current === 0)) {
      current.reset(durability);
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

