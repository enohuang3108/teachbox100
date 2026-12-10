"use client";

import type { GachaPhase } from "@/components/draw/types";
import { remainingIds } from "@/lib/gacha/draw";
import { useSound } from "@/lib/hooks/useSound";
import { defaultRng, pickIndex } from "@/lib/monopoly/rng";
import { useEffect, useMemo, useState } from "react";

/** 轉旋鈕到扭蛋停在地上、掀蓋到紙籤攤平；對應 components/draw/engine.js 的 drawTime */
const ROLL_MS = 1800;
const OPEN_MS = 1400;

/** 一輪抽扭蛋的進行狀態：按一次走一步。名字在轉的那一刻就抽好了 */
export function useGacha(entries: string[], putBack: boolean, sound: boolean) {
  const [phase, setPhase] = useState<GachaPhase>("ready");
  const [current, setCurrent] = useState<number | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const { playDiceSound, playAddSound, playCorrectSound } = useSound();
  const remaining = useMemo(
    () => remainingIds(entries.length, picked, current, putBack),
    [entries.length, picked, current, putBack],
  );

  useEffect(() => {
    if (phase !== "rolling" && phase !== "opening") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(
      () => {
        if (phase === "rolling") {
          setPhase("waiting");
          if (sound) playAddSound();
          return;
        }
        setPhase("revealed");
        setPicked((list) => (current === null ? list : [...list, current]));
        if (sound) playCorrectSound();
      },
      reduced ? 0 : phase === "rolling" ? ROLL_MS : OPEN_MS,
    );
    return () => window.clearTimeout(timer);
  }, [phase, current, sound, playAddSound, playCorrectSound]);

  const advance = () => {
    if (phase === "ready" && remaining.length) {
      setCurrent(remaining[pickIndex(remaining.length, defaultRng)]);
      setPhase("rolling");
      if (sound) playDiceSound();
    } else if (phase === "waiting") setPhase("opening");
    else if (phase === "revealed") {
      setCurrent(null);
      setPhase("ready");
    }
  };

  const restoreAll = () => {
    setPhase("ready");
    setCurrent(null);
    setPicked([]);
  };

  return {
    phase,
    label: current === null ? "" : entries[current],
    remaining: remaining.length,
    history: picked.map((id) => entries[id]),
    /** 沒得抽了：最後一顆看完結果才算 */
    exhausted: phase === "ready" && remaining.length === 0,
    advance,
    restoreAll,
  };
}
