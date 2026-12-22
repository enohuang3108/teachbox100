"use client";

import { useEffect, useRef } from "react";
import type { Shot, Side } from "@/lib/cannon/game";
import type { Insets } from "@/lib/hooks/useInsets";
import { useLiteEngine } from "@/lib/gl/use-lite-engine";
import { WORKER_SRC } from "./generated/worker-src";
import { cannon } from "./unit";

/**
 * CannonStage 裡代替 three.js 場景（CannonScene）的那一塊，規則跟 CannonScene 一樣：
 * shots 多了就照順序發射、變少（重開）或耐久換了就重蓋城堡。不畫自己的畫布，接手 LiteCanvas 已經交給 worker 的那個，
 * 開砲、運鏡、大小都用訊息告訴 worker；worker 回報打到了、城堡倒了、要閃一下。
 */
export default function LiteScene({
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
  onLanded: (shot: Shot) => void;
  showcase: "orbit" | "tour" | null;
}) {
  const played = useRef(0);
  const built = useRef(durability);
  const waiting = useRef(new Map<number, Shot>());
  const nextId = useRef(0);
  const collapsed = useRef(onCollapsed);
  collapsed.current = onCollapsed;
  const landed = useRef(onLanded);
  landed.current = onLanded;

  const state = useLiteEngine(cannon, WORKER_SRC, insets, {
    onStart: (lite) => lite.worker.postMessage({ type: "durability", durability: built.current }),
    // 沒有場景了：還在等的砲彈當場算打到
    onFail: () => {
      for (const shot of waiting.current.values()) landed.current(shot);
      waiting.current.clear();
    },
    onMessage: (data, lite) => {
      if (data.type === "land") {
        const shot = waiting.current.get(data.id as number);
        waiting.current.delete(data.id as number);
        if (shot) landed.current(shot);
      } else if (data.type === "collapsed") collapsed.current(data.side === 0 ? "red" : "blue");
      else if (data.type === "flash") {
        // 閃光是畫布元素的 CSS 濾鏡，在主執行緒做
        const s = data.strength as number;
        lite.canvas?.animate?.([{ filter: `brightness(${1 + 1.4 * s}) saturate(${1 + 0.5 * s})` }, { filter: "none" }], { duration: 420, easing: "ease-out" });
      }
    },
  });

  useEffect(() => {
    const lite = state.current;
    if (!lite || lite.failed) {
      // 沒有 OffscreenCanvas 或 WebGL2：不畫場景，開砲當下就算打到，題目與結果照常
      shots.slice(played.current).forEach((shot) => landed.current(shot));
      played.current = shots.length;
      return;
    }
    // 城堡還完好、耐久也沒變就不重蓋：從設定頁按開始時，運鏡接著走不會跳回起點
    if (shots.length < played.current || durability !== built.current) {
      lite.worker.postMessage({ type: "reset", durability });
      built.current = durability;
      played.current = 0;
      waiting.current.clear();
    }
    for (const shot of shots.slice(played.current)) {
      const id = ++nextId.current;
      waiting.current.set(id, shot);
      lite.worker.postMessage({ type: "fire", id, side: shot.from === "red" ? 0 : 1, damage: shot.damage, strong: shot.strong, power: shot.power ?? null });
    }
    played.current = shots.length;
  }, [shots, durability]);

  // 放在重開那段後面：reset 會清掉運鏡，這裡再依目前階段開回來
  useEffect(() => {
    state.current?.worker.postMessage({ type: "showcase", mode: showcase });
  }, [showcase, shots]);

  return null;
}
