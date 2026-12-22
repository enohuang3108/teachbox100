"use client";

import { getTheme } from "@/components/home/theme";
import { SpotButtons, useSpots, type Engine, type EngineProps, type SpotList } from "@/components/practice/Spots";
import { LiteCanvas } from "@/lib/gl/LiteCanvas";
import type { LiteUnit } from "@/lib/gl/lite-unit";
import { useLiteEngine } from "@/lib/gl/use-lite-engine";
import { useEffect, useImperativeHandle, useRef } from "react";

/**
 * 教學單元的 3D 世界（自己的引擎）：畫布在伺服器的 HTML 裡就有，不等 React 就畫好第一格。
 * 場景在 worker 裡（world.ts），狀態用訊息送過去；點得到的東西在畫面上的框由 worker 算好送回來。
 */
export const liteWorld = (unit: LiteUnit, bootUrl: string, workerSrc: string): Engine =>
  function LiteWorld({ state, shot, insets, cheer = false, spots, onSpots, onFail, handle }: EngineProps) {
    const { update, follow } = useSpots();
    const engine = useLiteEngine(unit, workerSrc, insets, {
      onStart: ({ worker }) => {
        worker.postMessage({ type: "mount", theme: getTheme() });
      },
      onMessage: (data) => {
        if (data.type === "spots") {
          update(data.spots as SpotList);
          onSpots?.(data.spots as SpotList);
        } else if (data.type === "missing") console.error(`${unit.name}：場景檔少了 ${data.count} 種形狀，重跑 node scripts/launcher/export-practice.mjs ${unit.name}`);
      },
      onFail,
    });
    const post = useRef((message: { type: string; [k: string]: unknown }) => engine.current?.worker.postMessage(message)).current;
    const last = useRef<Record<string, unknown>>({});
    useEffect(() => {
      if (!state) return;
      // 送過去的都是副本；場景程式靠「是不是同一個陣列」分辨換題，所以說一聲哪些沒換
      const next = state as Record<string, unknown>, same = Object.keys(next).filter((key) => next[key] === last.current[key]);
      last.current = next;
      post({ type: "state", state, same });
    }, [post, state]);
    useEffect(() => post({ type: "show", shot }), [post, shot]);
    useEffect(() => {
      if (cheer) post({ type: "cheer" });
    }, [post, cheer]);
    useImperativeHandle(handle, () => ({ call: (method, ...args) => post({ type: "call", method, args }) }), [post]);

    return (
      <div className="absolute inset-0 overflow-hidden">
        <LiteCanvas unit={unit} bootUrl={bootUrl} workerSrc={workerSrc} data-world className="absolute inset-0" canvasClassName="block size-full" />
        <SpotButtons spots={spots} follow={follow} />
      </div>
    );
  };
