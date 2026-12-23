"use client";

import "./plaza.css";
import { useTheme } from "@/components/home/theme";
import { LAYOUT } from "@/components/sponsor/generated/layout";
import { Person } from "@/components/sponsor/Person";
import type { Walker } from "@/lib/sponsor";
import Image from "next/image";
import type { CSSProperties } from "react";

const { x, y } = LAYOUT.newcomer;

/** 煙霧的每一球：往哪裡飄、多大，單位是地面 1 單位。中間三球最大，出現的那一刻把人整個遮住 */
const PUFFS = [
  [0, 0.9, 1.7], [-0.5, -0.8, 1.6], [0.7, -0.3, 1.7],
  [-2, 0.9, 1.15], [2.2, 0.7, 1.2], [-1.8, -1.3, 1], [2, -1.6, 1.05], [0.2, -2.5, 1.1], [-0.9, 2, 1], [1.2, 2, 0.95],
];

/** 感謝頁：火車到站後噗一團煙，剛加入的小人就出現了 */
export function Newcomer({ who }: { who: Walker }) {
  const theme = useTheme();
  if (!theme) return null;
  return (
    <div className="newcomer" data-theme={theme} style={{ left: `${x * 100}%`, top: `${y * 100}%` }}>
      <Person who={who} theme={theme} tag="你" />
      {PUFFS.map(([px, py, r], i) => (
        <Image key={i} src="/images/sponsor/puff.webp" alt="" width={96} height={96} priority className="puff" style={{ "--x": px, "--y": py, "--r": r, "--late": (i * 3) % 4 } as CSSProperties} />
      ))}
    </div>
  );
}
