"use client";

import { cn } from "@/lib/utils";
import { useLayoutEffect, useRef, type ReactNode } from "react";

type Shot = { x: number; y: number; zoom: number; tilt: number; turn: number };

/**
 * 設定頁的巡禮：貼著棋盤外圈繞一圈，經過中央，再拉遠看全景，一路不停。
 * x、y 是看棋盤的哪裡（中心是 0，邊緣 ±50，單位 % 棋盤大小）；tilt 往後仰幾度，turn 轉幾度。
 */
const SHOTS: Shot[] = [
  { x: -38, y: -24, zoom: 1.7, tilt: 48, turn: -14 },
  { x: -6, y: -24, zoom: 1.75, tilt: 50, turn: -6 },
  { x: 26, y: -22, zoom: 1.7, tilt: 48, turn: 8 },
  { x: 39, y: -4, zoom: 1.6, tilt: 44, turn: 18 },
  { x: 26, y: 32, zoom: 1.8, tilt: 46, turn: 12 },
  { x: -6, y: 34, zoom: 1.85, tilt: 48, turn: 2 },
  { x: -36, y: 26, zoom: 1.65, tilt: 46, turn: -10 },
  { x: -14, y: 2, zoom: 1.1, tilt: 38, turn: -14 },
  { x: 0, y: 0, zoom: 0.72, tilt: 34, turn: -16 },
  { x: -14, y: -14, zoom: 1.05, tilt: 40, turn: -18 },
];
/** 減少動態時停在全景 */
const OVERVIEW = SHOTS[8];
const TOUR_MS = 60_000;
const START_MS = 1200;
const STEPS = 12;

/** 取景框的中心：扣掉頂列、設定卡與左下標題 */
const toCss = ({ x, y, zoom, tilt, turn }: Shot) =>
  `translate(calc((var(--setup-w) + 0.75rem) / -2), -3rem) scale(${zoom}) rotateX(${tilt}deg) rotateZ(${turn}deg) translate(${-x}%, ${-y}%)`;

/** 站與站之間走平滑曲線，再照每一小段的距離配時間，整圈才等速 */
function tour(): Keyframe[] {
  const keys = Object.keys(SHOTS[0]) as (keyof Shot)[];
  const n = SHOTS.length;
  const path = Array.from({ length: n * STEPS + 1 }, (_, s) => {
    const i = Math.floor(s / STEPS), k = (s % STEPS) / STEPS;
    const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((j) => SHOTS[(j + n) % n]);
    return Object.fromEntries(
      keys.map((p) => [p, b[p] + 0.5 * k * (c[p] - a[p] + k * (2 * a[p] - 5 * b[p] + 4 * c[p] - d[p] + k * (3 * (b[p] - c[p]) + d[p] - a[p])))]),
    ) as Shot;
  });
  // 棋盤寬高 12:7；拉近拉遠與轉動也算進移動量
  const moved = path.map((p, i) => {
    const q = path[Math.max(0, i - 1)];
    return Math.hypot((p.x - q.x) * p.zoom, (p.y - q.y) * p.zoom * (7 / 12), Math.log(p.zoom / q.zoom) * 60, (p.turn - q.turn) * 0.7, (p.tilt - q.tilt) * 0.7);
  });
  const total = moved.reduce((sum, m) => sum + m, 0);
  let at = 0;
  return path.map((p, i) => ({ transform: toCss(p), offset: i === path.length - 1 ? 1 : (at += moved[i]) / total }));
}

/**
 * 看棋盤的鏡頭。設定時傾斜著沿棋盤慢慢移動，按開始就從當下的角度拉回正面，接著就是遊戲。
 * 用瀏覽器內建的動畫，不經過 React 重畫。
 */
export function BoardCamera({
  touring,
  onArrive,
  children,
}: {
  touring: boolean;
  /** 鏡頭停在正面了沒 */
  onArrive: (arrived: boolean) => void;
  children: ReactNode;
}) {
  const board = useRef<HTMLDivElement>(null);
  const toured = useRef(false);

  useLayoutEffect(() => {
    const element = board.current;
    if (!element) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (touring) {
      toured.current = true;
      onArrive(false);
      const animation = reduced
        ? element.animate([{ transform: toCss(OVERVIEW) }, { transform: toCss(OVERVIEW) }], { duration: 1, fill: "forwards" })
        : element.animate(tour(), { duration: TOUR_MS, iterations: Infinity });
      return () => {
        // 把停下來的角度留著，拉回正面時從這裡出發
        element.style.transform = getComputedStyle(element).transform;
        animation.cancel();
      };
    }
    const from = element.style.transform;
    element.style.transform = "";
    if (!toured.current || reduced || !from) {
      onArrive(true);
      return;
    }
    toured.current = false;
    const animation = element.animate([{ transform: from }, { transform: "none" }], {
      duration: START_MS,
      easing: "cubic-bezier(0.65, 0, 0.35, 1)",
    });
    animation.onfinish = () => onArrive(true);
    return () => animation.cancel();
  }, [touring, onArrive]);

  return (
    <div
      className={cn(
        "@container-size absolute grid place-items-center",
        touring ? "inset-x-2 top-20 bottom-2" : "inset-x-1 top-26 bottom-1 md:inset-x-16 md:top-8 md:bottom-2 md:portrait:top-12",
      )}
      style={{ perspective: "97vw", perspectiveOrigin: "calc(50% - var(--setup-w) / 2) 45%" }}
    >
      <div ref={board}>{children}</div>
    </div>
  );
}
