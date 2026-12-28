"use client";

import type { GachaPhase } from "@/components/draw/types";
import { remainingIds } from "@/lib/gacha/draw";
import { useSound } from "@/lib/hooks/useSound";
import { defaultRng, pickIndex } from "@/lib/monopoly/rng";
import { useEffect, useMemo, useRef, useState } from "react";

/** 轉旋鈕到扭蛋停在地上、掀蓋到紙籤攤平；對應 components/draw/engine.js 的 drawTime */
const ROLL_MS = 1800;
const OPEN_MS = 1400;
/** 扭蛋第一次碰到地上：components/home/islands/models.js 的 pose 在 0.8 秒掉出來，bounce 走到 1/2.75 時到底 */
const LAND_MS = (0.8 + 0.9 * (0.18 + 0.5 / 2.75)) * 1000;
/** 蓋子開始掀：drawTime 打開時從 1.85 秒走起，pose 在 1.9 秒掀 */
const LID_MS = (1.9 - 1.85) * 1000;

/** 一輪抽扭蛋的進行狀態：按一次走一步。名字在轉的那一刻就抽好了 */
export function useGacha(entries: string[], putBack: boolean, sound: boolean) {
  const [phase, setPhase] = useState<GachaPhase>("ready");
  const [current, setCurrent] = useState<number | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const { playDiceSound, playFile, stopFile } = useSound();
  const remaining = useMemo(
    () => remainingIds(entries.length, picked, current, putBack),
    [entries.length, picked, current, putBack],
  );

  // 響的那一刻才看音效開沒開：中途開關音效或調音量，不會重算時間又響一次。
  // 要排在換階段的 effect 前面：減少動態時兩個都是 0 毫秒，先響才換
  const cue = useRef<(name: "gacha-drop" | "gacha-open") => void>(() => {});
  useEffect(() => {
    cue.current = (name) => {
      if (sound) playFile(name);
    };
  }, [sound, playFile]);
  useEffect(() => {
    if (phase !== "rolling" && phase !== "opening") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(
      () => cue.current(phase === "rolling" ? "gacha-drop" : "gacha-open"),
      reduced ? 0 : phase === "rolling" ? LAND_MS : LID_MS,
    );
    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "rolling" && phase !== "opening") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(
      () => {
        if (phase === "rolling") {
          setPhase("waiting");
          return;
        }
        setPhase("revealed");
        setPicked((list) => (current === null ? list : [...list, current]));
      },
      reduced ? 0 : phase === "rolling" ? ROLL_MS : OPEN_MS,
    );
    return () => window.clearTimeout(timer);
  }, [phase, current]);

  useEffect(() => {
    if (!sound) stopFile("gacha-open");
  }, [sound, stopFile]);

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
    stopFile("gacha-open");
    setPhase("ready");
    setCurrent(null);
    setPicked([]);
  };

  return {
    picked,
    /** 重整後接著抽 */
    load: setPicked,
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
