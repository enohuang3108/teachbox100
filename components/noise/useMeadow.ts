"use client";

import { newHerd, stepHerd, type Zone } from "@/lib/noise/herd";
import { zoneOf } from "@/lib/noise/meter";
import { useNoiseStore } from "@/lib/noise/store";
import { useEffect, useState } from "react";
import type { MeadowLive } from "./MeadowWorld";
import { noiseOpening } from "./opening";
import { useNoiseMeter } from "./useNoiseMeter";

/**
 * 把麥克風的音量變成草地上的動物。一秒 60 次的音量只寫進 live，
 * React 只在區間或隻數變了才重畫。
 */
export function useMeadow() {
  const limit = useNoiseStore((s) => s.limit);
  const [zone, setZone] = useState<Zone>("quiet");
  const [count, setCount] = useState(0);
  const [live] = useState<MeadowLive>(() => noiseOpening(limit));
  const [held] = useState(() => ({ herd: newHerd() }));
  live.limit = limit;

  // 設定頁也能先開麥克風：柵欄跟著音量動，方便調敏感度；按「開始」之後動物才開始算
  const [playing, setPlaying] = useState(false);
  const mic = useNoiseMeter((level, now) => {
    live.level = level;
    if (!playing) return;
    const zone = zoneOf(level, live.limit), herd = (held.herd = stepHerd(held.herd, zone, now));
    live.count = herd.count;
    live.alert = herd.alert;
    live.scares = herd.scares;
    setZone(zone);
    setCount(herd.count);
  });
  const started = playing && mic.state === "on";
  useEffect(() => {
    if (mic.state === "on") return;
    live.level = 0;
    // 沒開成或中途斷線：回設定頁，重開麥克風不會自己開始
    if (mic.state !== "starting") setPlaying(false);
  }, [mic.state, live]);
  useEffect(() => {
    // 換一次開關就重新來過；嚇跑的次數接著算，不然重新開始那一刻會被當成又嚇跑一次
    held.herd = { ...newHerd(), scares: held.herd.scares };
    Object.assign(live, { demo: !started, level: 0, count: 0, alert: false });
    setZone("quiet");
    setCount(0);
  }, [started, held, live]);

  const start = () => {
    setPlaying(true);
    if (mic.state !== "on") void mic.start();
  };
  const stop = () => {
    setPlaying(false);
    mic.stop();
  };

  return { mic, playing, start, stop, started, zone, count, live };
}
