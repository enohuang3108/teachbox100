"use client";

import { newHerd, stepHerd, type Zone } from "@/lib/noise/herd";
import { zoneOf } from "@/lib/noise/meter";
import { useNoiseStore } from "@/lib/noise/store";
import { useEffect, useState } from "react";
import type { MeadowLive } from "./MeadowWorld";
import { useNoiseMeter } from "./useNoiseMeter";

/**
 * 把麥克風的音量變成草地上的動物。一秒 60 次的音量只寫進 live，
 * React 只在區間或隻數變了才重畫。
 */
export function useMeadow() {
  const limit = useNoiseStore((s) => s.limit);
  const [zone, setZone] = useState<Zone>("quiet");
  const [count, setCount] = useState(0);
  const [view] = useState<{ live: MeadowLive }>(() => ({
    live: { count: 0, alert: false, scares: 0, demo: true, level: 0, limit },
  }));
  const [held] = useState(() => ({ herd: newHerd() }));
  const { live } = view;
  live.limit = limit;

  const mic = useNoiseMeter((level, now) => {
    const zone = zoneOf(level, live.limit), herd = (held.herd = stepHerd(held.herd, zone, now));
    live.level = level;
    live.count = herd.count;
    live.alert = herd.alert;
    live.scares = herd.scares;
    setZone(zone);
    setCount(herd.count);
  });
  const started = mic.state === "on";
  useEffect(() => {
    // 換一次開關就重新來過；嚇跑的次數接著算，不然重新開始那一刻會被當成又嚇跑一次
    held.herd = { ...newHerd(), scares: held.herd.scares };
    Object.assign(live, { demo: !started, level: 0, count: 0, alert: false });
    setZone("quiet");
    setCount(0);
  }, [started, held, live]);

  return { mic, started, zone, count, view };
}
