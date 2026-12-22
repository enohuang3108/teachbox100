"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { SceneProps } from "@/components/territory/TerritoryStage";
import { useImpactFlash } from "@/components/territory/useImpactFlash";
import { LiteCanvas } from "@/lib/gl/LiteCanvas";
import { useLiteEngine } from "@/lib/gl/use-lite-engine";
import { cn } from "@/lib/utils";
import { BOOT_URL } from "./generated/boot";
import { WORKER_SRC } from "./generated/worker-src";
import { rememberCells, territory } from "./unit";

/**
 * TerritoryScene（three.js）的替身，props 一樣，但不畫自己的畫布：接手 TerritoryLiteCanvas 已經交給 worker 的那個，
 * 盤面、鏡頭、決勝都用訊息告訴 worker；演出的時間點（播音效、閃光、演完）由 worker 傳回來。
 */
export default function TerritoryLite({ board, planned, changed, view, insets, finale, onCast, onImpact, onFinale, onFail }: SceneProps) {
  const flash = useImpactFlash();
  const state = useLiteEngine(territory, WORKER_SRC, insets, {
    onFail,
    onMessage: ({ type }) => {
      if (type === "cast") onCast();
      else if (type === "glint") flash.glint(finale);
      else if (type === "impact") { flash.impact(); onImpact(); }
      else if (type === "done") onFinale();
    },
  });

  // 畫布在舞台外面（伺服器 HTML 就有）。手機的棋盤區高度看題目框剩多少，畫布跟著它；桌機鋪滿，兩邊本來就一樣高
  const area = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = area.current, holder = document.querySelector<HTMLElement>("[data-territory-canvas]");
    if (!el || !holder) return;
    const fit = () => { if (el.clientHeight > 1) holder.style.height = `${el.clientHeight}px`; };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => { observer.disconnect(); holder.style.height = ""; };
  }, []);

  const send = (message: Record<string, unknown>) => state.current?.worker.postMessage(message);
  // 排在 board 前面：這一手換手的土地留給演出換色
  useEffect(() => send({ type: "finale", winner: finale }), [finale]);
  const { cols, rows, cells } = board;
  useEffect(() => send({ type: "board", cols, rows, cells, changed }), [cols, rows, cells, changed]);
  useEffect(() => send({ type: "view", view }), [view]);
  // 下次直接開網址，啟動程式照這個大小先蓋島
  useEffect(() => rememberCells(planned), [planned]);

  return <div ref={area} aria-hidden className="pointer-events-none absolute inset-0">{flash.layer}</div>;
}

/** 自己引擎的畫布：位置跟 TerritoryStage 的棋盤區一樣（桌機鋪滿 svh；手機的設定頁只有設定卡） */
export function TerritoryLiteCanvas({ started = false }: { started?: boolean }) {
  return (
    <LiteCanvas
      unit={territory}
      bootUrl={BOOT_URL}
      workerSrc={WORKER_SRC}
      data-territory-canvas=""
      className={cn("pointer-events-none absolute inset-x-0 top-0 h-svh md:min-h-[32rem]", !started && "max-md:hidden")}
    />
  );
}
