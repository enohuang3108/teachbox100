"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { stageBox } from "@/components/draw/DrawStage";
import type { SceneProps, ToolKey } from "@/components/draw/types";
import { DRAW_SKY } from "@/components/home/stage";
import { engineOf, stopEngine, type EngineState } from "@/lib/gl/shell";
import { createTextureFeed, type TextureFeed } from "@/lib/gl/texture-feed";
import { InlineBoot } from "@/lib/gl/InlineBoot";
import { useLiteEngine } from "@/lib/gl/use-lite-engine";
import { BOOT_SRC, WORKER_SRC } from "./generated/worker-src";
import { draw, DRAW_BASE } from "./unit";
import { diceWords } from "./words/dice";
import { gachaWords } from "./words/gacha";
import { ichibanWords } from "./words/ichiban";
import { ladderWords } from "./words/ladder";
import { wheelWords } from "./words/wheel";

// 不用 three.js 版的 .draw-canvas：那個會等第一格再淡入，白板上晚 0.1 秒才看得清楚
const CANVAS_CLASS = "block size-full";
/** 離開一頁後多久收掉引擎：六頁共用同一張畫布，下一頁馬上會接手 */
const GRACE = 1000;
const pathOf = (view: SceneProps["view"]) => (view === "island" ? DRAW_BASE : `${DRAW_BASE}/${view}`);
const absolute = (path: string) => new URL(path, location.href).href; // worker 是 blob，自己不知道網站在哪

/** 每個 worker 一份：換頁時引擎沒重開，畫過的字也還在 */
const feeds = new WeakMap<Worker, TextureFeed>();
function feedOf({ worker }: EngineState) {
  let feed = feeds.get(worker);
  if (!feed) feeds.set(worker, (feed = createTextureFeed((message, transfer) => worker.postMessage(message, transfer))));
  return feed;
}

/**
 * hydrate 之前的舞台：畫布在伺服器 HTML 裡，啟動程式一看到就交給 worker。
 * 畫布之後會被 DrawLiteScene 搬走，不能是 React 的節點（卸載時會找不到），所以用 innerHTML 放。
 */
export const DrawLiteCanvas = ({ view }: { view: SceneProps["view"] }) => (
  <div data-draw-stage className={stageBox(view, false)}>
    <div aria-hidden className="absolute inset-0" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `<canvas id="${draw.canvasId}" class="${CANVAS_CLASS}" style="background:${DRAW_SKY}"></canvas>` }} />
    <InlineBoot unitKey={draw.key} workerSrc={WORKER_SRC} bootSrc={BOOT_SRC} />
  </div>
);

/** 開好的引擎的畫布搬進這一頁；還沒有就在這裡做一張 */
function adopt(host: HTMLElement, path: string) {
  const old = engineOf(draw.key);
  if (old?.failed) stopEngine(draw.key, old); // 顯示卡收走過：上一頁已經離開，重新開一個
  const canvas = engineOf(draw.key)?.canvas;
  if (canvas) {
    canvas.style.background = DRAW_SKY; // 引擎的底是透明的；預熱時做的畫布還沒有底色
    return void host.append(canvas);
  }
  const fresh = Object.assign(document.createElement("canvas"), { id: draw.canvasId, className: CANVAS_CLASS });
  fresh.style.background = DRAW_SKY;
  host.append(fresh);
  draw.start({ source: WORKER_SRC }, undefined, undefined, path);
}

/** DrawScene（three.js）的替身：局面用訊息送給 worker，字在這裡畫好傳過去，名牌與把手照 worker 回報的位置擺 */
export function DrawLiteScene({ view, started, wheel, gacha, dice, players, ladder, pull, lever, ichiban, peel, lifted, onTicket, onLand, insets, tags, onTap, onFail }: SceneProps) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef({ onTap, onTicket, onLand, onFail, tags, lever });
  latest.current = { onTap, onTicket, onLand, onFail, tags, lever };
  const path = pathOf(view);

  useLayoutEffect(() => adopt(host.current!, path), [path]);
  const state = useLiteEngine(draw, WORKER_SRC, insets, {
    onFail: () => latest.current.onFail(),
    onMessage: (data, { canvas }) => {
      const { onTap, onTicket, onLand, onFail, tags, lever } = latest.current;
      if (data.type === "land") for (const player of data.players as number[]) onLand?.(player);
      else if (data.type === "ticket-fail") onFail(); // 會撕開的模型抓不到就改用文字版
      else if (data.type === "tap") {
        if (data.ticket !== null) onTicket?.(data.ticket as number);
        onTap?.(data.machine as ToolKey | null);
      } else if (data.type === "hover" && canvas) canvas.style.cursor = (onTicket && data.ticket !== null) || (onTap && data.machine) ? "pointer" : "";
      else if (data.type === "places") {
        for (const [key, [x, y]] of Object.entries((data.tags ?? {}) as Record<ToolKey, [number, number]>)) {
          const el = tags?.[key as ToolKey];
          if (el) Object.assign(el.style, { left: "0", top: "0", translate: "none", transform: `translate(-50%,-50%) translate(${x}px,${y}px)` });
        }
        const at = data.lever as Record<"left" | "top" | "width" | "height" | "mouthX" | "mouthY" | "ball", number> | null;
        if (!at || !lever) return;
        for (const side of ["left", "top", "width", "height"] as const) lever.style[side] = `${at[side]}px`;
        for (const [name, value] of [["--mouth-x", at.mouthX], ["--mouth-y", at.mouthY], ["--ball", at.ball]] as const) lever.style.setProperty(name, String(value));
      }
    },
  }, { path, grace: GRACE });
  const send = (message: { type: string; [k: string]: unknown }) => state.current?.worker.postMessage(message);
  const sendRef = useRef(send);
  sendRef.current = send;

  // 點擊與滑過：座標送進 worker，點到哪一台由它算（訊息 tap、hover）
  useEffect(() => {
    const element = host.current!;
    const point = (event: MouseEvent) => {
      const box = element.getBoundingClientRect();
      // 全螢幕時舞台可能縮放過，換回畫布自己的座標
      const scale = element.clientWidth / box.width;
      return { x: (event.clientX - box.left) * scale, y: (event.clientY - box.top) * scale, tickets: !!latest.current.onTicket };
    };
    const click = (event: MouseEvent) => sendRef.current({ type: "tap", ...point(event) });
    const move = (event: PointerEvent) => sendRef.current({ type: "point", ...point(event), mouse: event.pointerType === "mouse" });
    element.addEventListener("click", click);
    element.addEventListener("pointermove", move);
    return () => {
      element.removeEventListener("click", click);
      element.removeEventListener("pointermove", move);
      const canvas = element.querySelector("canvas");
      if (canvas) canvas.style.cursor = "";
    };
  }, []);

  const { labels, rotation, spinMs } = wheel;
  useEffect(() => { if (state.current) sendRef.current({ type: "wheel", count: wheelWords(feedOf(state.current), labels), rotation, ms: spinMs }); }, [state, labels, rotation, spinMs]);
  useEffect(() => {
    const { faces, ...rest } = dice;
    if (state.current && dice.mode === "text") diceWords(feedOf(state.current), faces);
    sendRef.current({ type: "dice", ...rest });
  }, [state, dice]);
  useEffect(() => sendRef.current({ type: "players", count: players }), [players]);
  useEffect(() => {
    if (state.current) ladderWords(feedOf(state.current), ladder ?? null);
    sendRef.current({ type: "ladder", view: ladder ?? null });
  }, [state, ladder]);
  useEffect(() => pull?.on("change", (k) => sendRef.current({ type: "pull", k })), [pull]);
  useEffect(() => {
    const { prize, ...rest } = ichiban;
    if (state.current) ichibanWords(feedOf(state.current), ichiban);
    sendRef.current({ type: "ichiban", ...rest, hasPrize: !!prize });
  }, [state, ichiban]);
  useEffect(() => sendRef.current({ type: "lift", index: lifted }), [lifted]);
  useEffect(() => {
    if (!peel) return;
    sendRef.current({ type: "ticket-load", model: absolute("/3d_model/ichiban-crayon.glb"), sheet: absolute("/images/ichiban/tickets.webp") });
    return peel.on("change", (k) => sendRef.current({ type: "peel", k }));
  }, [peel]);
  const { count, total, phase, label } = gacha;
  useEffect(() => {
    if (state.current && phase === "rolling") gachaWords(feedOf(state.current), label);
    sendRef.current({ type: "gacha", count, total, phase });
    if (view === "dice") sendRef.current({ type: "dice-load", url: absolute("/3d_model/dice-throws.json") });
    sendRef.current({ type: "show", view, started, phase });
  }, [state, count, total, phase, label, view, started]);
  // 換了要擺的元素就請 worker 重送一次位置
  useEffect(() => {
    sendRef.current({ type: "tags", on: !!tags });
    return () => { for (const el of Object.values(tags ?? {})) for (const name of ["left", "top", "transform", "translate"]) el?.style.removeProperty(name); };
  }, [tags, lever]);

  return <div ref={host} aria-hidden className="absolute inset-0" />;
}
