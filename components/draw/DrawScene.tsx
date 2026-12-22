"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { revealStage } from "@/components/atoms/Wipe";
import { createDrawEngine } from "./engine";
import { loadIchibanModel } from "@/lib/ichiban/model";
import type { SceneProps, ToolKey } from "./types";

type Engine = ReturnType<typeof createDrawEngine>;

// /draw 與底下五頁共用同一張畫布：換頁時把它搬到新頁面，鏡頭才能從島一路飛到機器前
let shared: { canvas: HTMLCanvasElement; engine: Engine; lost: boolean; onLost: () => void; onLand: (player: number) => void } | null = null;
let users = 0;
let closing: ReturnType<typeof setTimeout> | undefined;

function drop() {
  shared?.engine.dispose();
  shared?.canvas.remove();
  shared = null;
}

function open() {
  if (shared?.lost) drop();
  if (shared) return shared;
  const canvas = document.createElement("canvas");
  canvas.className = "draw-canvas block size-full";
  const next = { canvas, lost: false, onLost: () => {}, onLand: (_: number) => {}, engine: null as unknown as Engine };
  next.engine = createDrawEngine(canvas, {
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    onLost: () => {
      next.lost = true;
      next.onLost();
    },
    onLand: (player) => next.onLand(player),
  });
  revealStage(canvas);
  return (shared = next);
}

export default function DrawScene({
  view,
  started,
  wheel,
  gacha,
  dice,
  players,
  ladder,
  pull,
  lever,
  ichiban,
  peel,
  lifted,
  onTicket,
  onLand,
  insets,
  tags,
  onTap,
  onFail,
}: SceneProps) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const latest = useRef({ insets, onTap, onFail, onTicket, onLand });
  latest.current = { insets, onTap, onFail, onTicket, onLand };
  const fit = useRef(() => {});

  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    let scene: NonNullable<typeof shared>;
    try {
      scene = open();
    } catch {
      latest.current.onFail();
      return;
    }
    users++;
    clearTimeout(closing);
    scene.onLost = () => latest.current.onFail();
    scene.onLand = (player) => latest.current.onLand?.(player);
    element.append(scene.canvas);
    engine.current = scene.engine;
    fit.current = () => scene.engine.resize(element.clientWidth, element.clientHeight, latest.current.insets);

    const { canvas } = scene;
    const point = (event: MouseEvent): [number, number] => {
      const box = canvas.getBoundingClientRect();
      // 全螢幕時舞台可能縮放過，換回畫布自己的座標
      const scale = canvas.clientWidth / box.width;
      return [(event.clientX - box.left) * scale, (event.clientY - box.top) * scale];
    };
    const click = (event: MouseEvent) => {
      const { onTap, onTicket } = latest.current;
      const ticket = onTicket ? scene.engine.pickTicket(...point(event)) : null;
      if (ticket !== null) onTicket?.(ticket);
      onTap?.(scene.engine.pick(...point(event)) as ToolKey | null);
    };
    const move = (event: PointerEvent) => {
      const { onTap, onTicket } = latest.current;
      const ticket = onTicket ? scene.engine.pickTicket(...point(event)) : null;
      if (onTicket && event.pointerType === "mouse") scene.engine.liftTicket(ticket);
      canvas.style.cursor = ticket !== null || (onTap && scene.engine.pick(...point(event))) ? "pointer" : "";
    };
    canvas.addEventListener("click", click);
    canvas.addEventListener("pointermove", move);
    const observer = new ResizeObserver(() => fit.current());
    observer.observe(element);
    return () => {
      observer.disconnect();
      canvas.removeEventListener("click", click);
      canvas.removeEventListener("pointermove", move);
      canvas.style.cursor = "";
      engine.current = null;
      scene.onLost = () => {};
      scene.onLand = () => {};
      // 下一頁馬上會接手；一秒內沒人要才收掉
      if (--users === 0) closing = setTimeout(drop, 1000);
    };
  }, []);

  const { labels, rotation, spinMs } = wheel;
  useEffect(() => engine.current?.setWheel(labels, rotation, spinMs), [labels, rotation, spinMs]);
  useEffect(() => engine.current?.setDice(dice), [dice]);
  useEffect(() => engine.current?.setPlayers(players), [players]);
  useEffect(() => engine.current?.setLadder(ladder ?? null), [ladder]);
  useEffect(() => engine.current?.setLever(lever ?? null), [lever]);
  useEffect(() => pull?.on("change", (k) => engine.current?.pullLadder(k)), [pull]);
  useEffect(() => engine.current?.setIchiban(ichiban), [ichiban]);
  useEffect(() => engine.current?.liftTicket(lifted), [lifted]);
  useEffect(() => {
    const now = engine.current;
    if (!now || !peel) return;
    // 會撕開的模型抓不到就改用文字版
    void now.loadTicket(loadIchibanModel).then((ok: boolean) => !ok && engine.current && latest.current.onFail());
    return peel.on("change", (k) => now.peel(k));
  }, [peel]);
  const { count, total, phase, label } = gacha;
  useEffect(() => {
    engine.current?.setGacha({ count, total, phase, label });
    engine.current?.show(view, started);
  }, [count, total, phase, label, view, started]);
  useEffect(() => fit.current(), [insets]);
  useEffect(() => {
    const now = engine.current;
    if (!now || !tags) return;
    const keys = Object.keys(tags) as ToolKey[];
    keys.forEach((key) => now.tag(key, tags[key] ?? null));
    return () => keys.forEach((key) => now.tag(key, null));
  }, [tags]);

  return <div ref={host} aria-hidden className="absolute inset-0" />;
}
