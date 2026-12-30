"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { IslandFrame, type IslandProps } from "@/components/monopoly/IslandFrame";
import type { EngineState } from "@/lib/gl/shell";
import { watchSlow } from "@/lib/gl/slow-report";
import { unitFontFaces } from "@/lib/gl/unit-font-faces";
import { useLiteEngine } from "@/lib/gl/use-lite-engine";
import { useInsets } from "@/lib/hooks/useInsets";
import { BOOT_SRC, WORKER_SRC } from "./generated/worker-src";
import { monopoly, slim } from "./unit";

/** 結算頁與平面棋盤沒有島：畫布在遊戲外面，要另外藏 */
export function showStage(on: boolean) {
  const box = document.querySelector<HTMLElement>("[data-monopoly-stage]");
  if (box) box.style.visibility = on ? "" : "hidden";
}

/** 已經有元件接過的引擎：再換一個元件來接（重新開始、換一局）就從頭來 */
const taken = new WeakSet<EngineState>();

/** BoardIsland（three.js）的替身：接手 MonopolyLiteCanvas 已經交給 worker 的畫布，局面用訊息送過去 */
export function LiteIsland({ landing, onArrive, onFail, ...props }: IslandProps) {
  const { touring, players, walking } = props;
  const middle = useRef<HTMLDivElement>(null);
  const mine = useRef<EngineState | null>(null); // StrictMode 拆了再掛上是同一個元件，不算換一局
  const slow = useRef<ReturnType<typeof watchSlow> | null>(null);
  const [frame, insets] = useInsets();
  const state = useLiteEngine(monopoly, WORKER_SRC, insets, {
    onFail,
    onStart: (lite) => {
      const fresh = taken.has(lite) && mine.current !== lite;
      lite.worker.postMessage({ type: "mount", fresh, touring });
      if (!taken.has(lite)) void unitFontFaces().then((faces) => lite.worker.postMessage({ type: "fonts", faces }));
      if (!taken.has(lite)) slow.current = watchSlow(lite, monopoly.key);
      taken.add(lite);
      mine.current = lite;
    },
    onMessage: (data, lite) => {
      if (data.type === "center") for (const [name, value] of Object.entries(data.box as Record<string, number>)) middle.current?.style.setProperty(name, `${value}px`);
      else if (data.type === "arrive") onArrive(data.arrived as boolean);
      else if (data.type === "tiles") {
        lite.canvas?.setAttribute("data-tiles", ""); // 格子的字與圖都畫上了（測試用）
        slow.current?.done({ text: data.text as number, pictures: data.pictures as number });
      }
    },
  });

  // 掛上時也會跑：接上 worker 的當下補送現在的局面。tour 先送，直接是遊戲中的話鏡頭不用飛
  useEffect(() => state.current?.worker.postMessage({ type: "tour", on: touring }), [state, touring]);
  useEffect(() => state.current?.worker.postMessage({ type: "players", players: players.map(slim), walking }), [state, players, walking]);
  useEffect(() => {
    if (landing) state.current?.worker.postMessage({ type: "land", pos: landing.pos, color: landing.color });
  }, [state, landing]);
  useLayoutEffect(() => {
    showStage(true);
    return () => {
      showStage(false);
      slow.current?.stop();
    };
  }, []);

  return <IslandFrame frame={frame} middle={middle} {...props} />;
}
