"use client";

import { revealStage } from "@/lib/reveal-stage";
import { getTheme } from "@/components/home/theme";
import { settle } from "@/lib/page-settled";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef } from "react";
import { createWorld } from "./engine";
import { SpotButtons, useSpots, type Engine, type EngineProps } from "./Spots";

type Held = ReturnType<typeof createWorld>;

/**
 * 一個單元的 place 用 three.js 畫：只給開發用的 /three/<單元>（app/three），匯出場景檔的來源與畫面對照都看它。
 * 正式網址是 components/practice-lite/LiteWorld.tsx，跑同一份場景程式。
 */
export const threeWorld = (place: (ctx: never) => unknown): Engine =>
  function World({ state, shot, insets, cheer = false, spots, onSpots, onFail, handle }: EngineProps) {
    const host = useRef<HTMLDivElement>(null);
    const held = useRef<{ engine: Held; canvas: HTMLCanvasElement } | null>(null);
    const { update, follow } = useSpots();
    const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
    const latest = useRef({ insets, onFail, onSpots });
    latest.current = {
      insets,
      onSpots,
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
            onSpots: (list) => {
              update(list);
              latest.current.onSpots?.(list);
            },
            onLost: () => latest.current.onFail(),
          });
          held.current = { engine, canvas };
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
    }, [update]);

    useLayoutEffect(() => { if (state) held.current?.engine.set(state); }, [state]);
    useLayoutEffect(() => held.current?.engine.show(shot), [shot]);
    useLayoutEffect(() => fit.current(), [insets]);
    useEffect(() => {
      if (cheer) held.current?.engine.cheer();
    }, [cheer]);
    useImperativeHandle(handle, () => ({ call: (method, ...args) => held.current?.engine.call(method, args) }), []);

    return (
      <div className="absolute inset-0 overflow-hidden">
        <div ref={host} aria-hidden data-world className="absolute inset-0" />
        <SpotButtons spots={spots} follow={follow} />
      </div>
    );
  };
