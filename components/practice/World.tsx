"use client";

import { revealStage } from "@/components/atoms/Wipe";
import { getTheme } from "@/components/home/theme";
import type { Insets } from "@/lib/hooks/useInsets";
import { cn } from "@/lib/utils";
import { settle } from "@/lib/page-settled";
import { useEffect, useLayoutEffect, useRef } from "react";
import { createWorld } from "./engine";

type Engine = ReturnType<typeof createWorld>;

/** 場景裡點得到的東西：引擎算出它在畫面上的框，這裡疊一顆真的按鈕 */
export interface Spot {
  key: string;
  label: string;
  onPress: (event: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  className?: string;
}

export interface WorldProps {
  /** 設定頁還是練習中；鍵是 place 的 shots */
  shot: string;
  insets: Insets;
  /** 由 false 變 true 時，場景裡的人和羊一起歡呼 */
  cheer?: boolean;
  spots?: Spot[];
  /** 沒有 WebGL，或顯示卡中途收走 */
  onFail: () => void;
}

/**
 * 把一個單元的 place 畫在首頁那個世界裡。只能經過 next/dynamic（ssr: false）載入，three.js 才不會進頁面的主程式。
 * state 原封不動交給 place.set。
 */
export default function World({
  place,
  state,
  shot,
  insets,
  cheer = false,
  spots,
  onFail,
}: WorldProps & { place: (ctx: never) => unknown; state: unknown }) {
  const host = useRef<HTMLDivElement>(null);
  const held = useRef<{ engine: Engine; canvas: HTMLCanvasElement } | null>(null);
  // 按鈕的 ref 比建引擎的 effect 早跑，先記著，引擎建好再一起交給它
  const buttons = useRef(new Map<string, HTMLElement>());
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef({ insets, onFail });
  latest.current = {
    insets,
    // 畫不出來也要說頁面好了，等 3D 的統計與離線才會開始
    onFail: () => {
      settle();
      onFail();
    },
  };
  const fit = useRef(() => {});

  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    // StrictMode 會先卸載再掛上：畫布收掉就不能再用，所以晚一拍才收
    clearTimeout(closing.current);
    if (!held.current) {
      const canvas = document.createElement("canvas");
      canvas.className = "block size-full opacity-0 transition-opacity duration-(--duration-slow) ease-out data-drawn:opacity-100";
      try {
        const engine = createWorld(canvas, {
          place: place as never,
          theme: getTheme(),
          still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onLost: () => latest.current.onFail(),
        });
        held.current = { engine, canvas };
        buttons.current.forEach((button, key) => engine.tag(key, button));
      } catch (error) {
        if (process.env.NODE_ENV === "development") console.error(error);
        latest.current.onFail();
        return;
      }
      element.append(canvas);
      revealStage(canvas);
    }
    const { engine } = held.current;
    fit.current = () => engine.resize(element.clientWidth, element.clientHeight, latest.current.insets);
    const observer = new ResizeObserver(() => fit.current());
    observer.observe(element);
    return () => {
      observer.disconnect();
      closing.current = setTimeout(() => {
        held.current?.engine.dispose();
        held.current?.canvas.remove();
        held.current = null;
      }, 0);
    };
  }, [place]);

  useLayoutEffect(() => held.current?.engine.set(state), [state]);
  useLayoutEffect(() => held.current?.engine.show(shot), [shot]);
  useLayoutEffect(() => fit.current(), [insets]);
  useEffect(() => {
    if (cheer) held.current?.engine.cheer();
  }, [cheer]);

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div ref={host} aria-hidden data-world className="absolute inset-0" />
      {spots?.map(({ key, label, onPress, disabled, className }) => (
        <button
          key={key}
          ref={(element) => {
            if (element) buttons.current.set(key, element);
            held.current?.engine.tag(key, element);
            return () => {
              buttons.current.delete(key);
              held.current?.engine.tag(key, null);
            };
          }}
          type="button"
          aria-label={label}
          disabled={disabled}
          onClick={onPress}
          className={cn("absolute top-0 left-0 rounded-xl outline-offset-2", className)}
        />
      ))}
    </div>
  );
}
