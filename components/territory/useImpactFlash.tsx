"use client";

import { useRef } from "react";
import type { Side } from "@/lib/territory/rules";

/** 決勝時整個畫面閃一下：天上那道光是贏家的顏色，落地是白的。layer 疊在 3D 上面 */
export function useImpactFlash() {
  const ref = useRef<HTMLDivElement>(null);
  const light = (color: string, strength: number, duration: number) =>
    ref.current?.animate([{ backgroundColor: color, opacity: strength }, { backgroundColor: color, opacity: 0 }], { duration, easing: "ease-out" });
  return {
    layer: <div ref={ref} aria-hidden className="pointer-events-none absolute inset-0 opacity-0" />,
    glint: (winner: Side | null) => light(winner === "left" ? "var(--brand-blue)" : "var(--brand-red)", 0.45, 600),
    impact: () => light("var(--paper)", 0.5, 450),
  };
}
