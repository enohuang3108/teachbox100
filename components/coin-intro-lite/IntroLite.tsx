"use client";

import type { IntroSceneProps } from "@/components/coin-intro/MoneyGallery";
import { getTheme } from "@/components/home/theme";
import { LiteCanvas } from "@/lib/gl/LiteCanvas";
import { unitFontFaces } from "@/lib/gl/unit-font-faces";
import { useLiteEngine } from "@/lib/gl/use-lite-engine";
import { cn } from "@/lib/utils";
import { useEffect, useRef } from "react";
import { BOOT_SRC, WORKER_SRC } from "./generated/worker-src";
import { coinIntro } from "./unit";

/** 認識新臺幣的 3D 展場（自己的引擎）：畫布在伺服器的 HTML 裡就有，錢上面疊真的按鈕，位置由 worker 算好送來 */
export default function IntroLite({ view, insets, spots, onReady, onFail }: IntroSceneProps) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const state = useLiteEngine(coinIntro, WORKER_SRC, insets, {
    onStart: ({ worker, complete }) => {
      if (complete !== null) onReady(); // React 接上之前就到齊了
      worker.postMessage({ type: "mount", theme: getTheme() });
      void unitFontFaces().then((faces) => worker.postMessage({ type: "fonts", faces }));
    },
    onMessage: (data) => {
      if (data.type === "complete") onReady();
      if (data.type !== "spots") return;
      const rects = data.rects as number[];
      buttons.current.forEach((button, i) => {
        const [x0, y0, x1, y1] = rects.slice(i * 4, i * 4 + 4);
        if (button) Object.assign(button.style, { transform: `translate(${x0}px,${y0}px)`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
      });
    },
    onFail,
  });
  useEffect(() => state.current?.worker.postMessage({ type: "view", ...view }), [view, state]);

  return (
    <div className="absolute inset-0 overflow-hidden">
      <LiteCanvas unit={coinIntro} bootSrc={BOOT_SRC} workerSrc={WORKER_SRC} className="absolute inset-0" canvasClassName="block size-full" />
      {spots.map(({ key, label, onPress, className }, i) => (
        <button
          key={key}
          ref={(element) => {
            buttons.current[i] = element;
          }}
          type="button"
          aria-label={label}
          onClick={onPress}
          // 看某一件時收掉全部的按鈕，才不會有看不見的按鈕留在說明卡底下
          className={cn("absolute top-0 left-0 rounded-xl outline-offset-2", view.value !== null && "invisible", className)}
        />
      ))}
    </div>
  );
}
