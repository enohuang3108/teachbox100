"use client";

import { ExamMode } from "@/components/timer/ExamMode";
import { TimerDial } from "@/components/timer/TimerDial";
import type { TimerSetup } from "@/lib/timer/share";
import { cn } from "@/lib/utils";
import { useLayoutEffect, useRef } from "react";

/**
 * 設定頁左邊：開始之後會看到的那個畫面，放不下就等比縮小，跟著設定即時變。
 * 按鈕不放：預覽不能按，放了只會多一顆假的「開始」。
 */
export function TimerPreview({ mode, seconds, date, slots, warnMin }: TimerSetup) {
  const frame = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const [box, content] = [frame.current!, inner.current!];
    const fit = () => {
      const k = Math.min(1, box.clientWidth / content.offsetWidth, box.clientHeight / content.offsetHeight);
      content.style.transform = `translate(-50%, -50%) scale(${k || 1})`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="relative h-dvh max-md:hidden">
      <div ref={frame} className="absolute top-24 right-[calc(var(--setup-w)+2.5rem)] bottom-40 left-10">
        {/* 寬度跟使用畫面一樣，換行與大小才會一致 */}
        <div ref={inner} className={cn("absolute top-1/2 left-1/2", mode === "exam" ? "w-[min(56rem,calc(100vw-4rem))]" : "w-[30rem]")}>
          {mode === "exam" ? (
            <ExamMode date={date} slots={slots} warnMin={warnMin} soundOn={false} />
          ) : (
            <TimerDial remaining={seconds} total={seconds} done={false} />
          )}
        </div>
      </div>
    </div>
  );
}
