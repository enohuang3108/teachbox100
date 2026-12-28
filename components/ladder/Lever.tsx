"use client";

import type { MotionValue } from "motion/react";
import { useRef } from "react";

/** 拉不到三成彈珠上不去，跳一下又掉回來 */
const ENOUGH = 0.3;

/** 疊在 3D 彈簧上的透明把手（位置與大小由場景擺）：往下拉、放開就發射下一位；點一下或按 Enter 由機器自己拉 */
export function Lever({ ref, pull, onLaunch }: { ref: React.Ref<HTMLButtonElement>; pull: MotionValue<number>; onLaunch?: (byHand: boolean) => void }) {
  const drag = useRef<{ from: number; held: boolean; moved: boolean } | null>(null);
  const release = (fire: boolean) => {
    const power = pull.get();
    if (drag.current) drag.current.held = false;
    pull.set(0);
    if (fire && power >= ENOUGH) onLaunch?.(true);
  };

  return (
    <button
      ref={ref}
      type="button"
      aria-label="拉彈簧發射下一位"
      disabled={!onLaunch}
      className="absolute cursor-grab touch-none rounded-2xl select-none active:cursor-grabbing disabled:cursor-default"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { from: e.clientY, held: true, moved: false };
      }}
      onPointerMove={(e) => {
        if (!drag.current?.held) return;
        const down = e.clientY - drag.current.from;
        if (Math.abs(down) > 4) drag.current.moved = true;
        // 拉三分之一個把手高就到底，比彈簧真正縮的多一點，力道才好控制
        if (drag.current.moved) pull.set(Math.min(1, Math.max(0, down / (e.currentTarget.offsetHeight * 0.33))));
      }}
      onPointerUp={() => release(true)}
      onPointerCancel={() => release(false)}
      onClick={() => {
        // 拉完放開也會有一次 click，那次已經處理過了
        const moved = drag.current?.moved;
        drag.current = null;
        if (!moved) onLaunch?.(false);
      }}
    />
  );
}
