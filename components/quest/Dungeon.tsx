import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * 打怪闖關的地下城場景，照平面貼紙風畫：暖米色石磚牆、石拱門、牆上火把。
 * 地下城常畫得很暗，但教室要投影、牆上還有心和血條，所以牆用亮的，只有門洞是深的。
 * 配色在 globals.css 的 --quest-*（跟怪物同一組）。
 */

const LINE = "var(--quest-line)";

/** 整面牆：磚塊跟著區塊大小縮放，左右各一支火把；比賽模式兩扇門佔滿寬度，火把改掛到門上方 */
export function DungeonWall({ high = false }: { high?: boolean }) {
  const id = useId().replace(/:/g, "");
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-2">
      <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <defs>
          {/* 一格兩排磚，第二排錯開半塊；每排一塊顏色深一點，牆面才不會像格子紙 */}
          <pattern id={`${id}b`} width="80" height="40" patternUnits="userSpaceOnUse">
            <rect width="80" height="40" style={{ fill: "var(--quest-wall)" }} />
            <rect x="2" y="2" width="36" height="16" rx="3" style={{ fill: "var(--quest-brick)" }} />
            <rect x="22" y="22" width="36" height="16" rx="3" style={{ fill: "var(--quest-brick)" }} />
            <path d="M0 20 H80 M0 40 H80 M40 0 V20 M80 0 V20 M20 20 V40 M60 20 V40" stroke={LINE} strokeOpacity={0.16} strokeWidth="2" />
          </pattern>
          <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--quest-line)" stopOpacity={0.18} />
            <stop offset="0.35" stopColor="var(--quest-line)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <rect width="400" height="400" fill={`url(#${id}b)`} />
        {/* 天花板那邊暗一點，空間才有深度 */}
        <rect width="400" height="400" fill={`url(#${id}s)`} />
      </svg>
      <Torch className={cn("absolute left-[5%]", high ? "top-[9%]" : "top-[34%]")} />
      <Torch className={cn("absolute right-[5%] [&_.quest-flame]:[animation-delay:-0.45s]", high ? "top-[9%]" : "top-[34%]")} />
    </div>
  );
}

function Torch({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 40 90" className={cn(className, "w-[clamp(1.6rem,3.4cqw,3.6rem)] overflow-visible")}>
      {/* 火焰：外黃內白，底部固定、尖端晃 */}
      <g className="quest-flame">
        <path d="M20 4 C28 14 32 22 30 32 C29 39 24 42 20 42 C16 42 11 39 10 32 C9 24 14 18 16 10 C18 16 19 18 21 18 C21 12 20 8 20 4 Z" style={{ fill: "var(--quest-crown)" }} stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M20 22 C24 27 25 31 24 35 C23 38 21 39 20 39 C18 39 16 38 16 35 C15 31 17 27 20 22 Z" style={{ fill: "var(--quest-puff)" }} />
      </g>
      {/* 碗、木柄、牆上的鐵架 */}
      <path d="M8 40 H32 L28 50 H12 Z" style={{ fill: "var(--quest-iron)" }} stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M16 50 H24 L22 82 H18 Z" style={{ fill: "var(--quest-tunic)" }} stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="10" y="60" width="20" height="6" rx="2" style={{ fill: "var(--quest-iron)" }} stroke={LINE} strokeWidth="2.5" />
    </svg>
  );
}

/**
 * 怪物身後的拱門與地板，座標跟怪物一樣是 0–120（怪物腳在 y≈110）。
 * 牆跟地板的交界線在 y=94，落在怪物身後，怪物才是站在地上而不是貼在牆上。
 * 地板往左右畫得很寬，被場景外框裁掉；比賽模式兩扇門的地板線同高，接得起來。
 */
export function Doorway() {
  // 拱門比怪物大一圈：門洞寬 100、兩側直到 y=36，上面半圓；石框厚 9
  const inner = "M10 94 V36 A50 50 0 0 1 110 36 V94 Z";
  const outer = "M1 94 V36 A59 59 0 0 1 119 36 V94 Z";
  // 拱石的接縫：沿著半圓放射
  const joints = [150, 120, 60, 30].map((deg) => {
    const r = (deg * Math.PI) / 180;
    return `M${60 + Math.cos(r) * 50} ${36 - Math.sin(r) * 50} L${60 + Math.cos(r) * 59} ${36 - Math.sin(r) * 59}`;
  });
  return (
    <svg viewBox="0 0 120 120" aria-hidden className="pointer-events-none absolute inset-0 -z-1 size-full overflow-visible">
      <rect x="-600" y="94" width="1320" height="600" style={{ fill: "var(--quest-floor)" }} />
      {/* 地板的接縫越往前越疏，看起來是平躺的 */}
      <path d="M-600 94 H720" stroke={LINE} strokeOpacity={0.35} strokeWidth="1.6" />
      <path d="M-600 100 H720 M-600 110 H720 M-600 126 H720 M-600 150 H720" stroke={LINE} strokeOpacity={0.12} strokeWidth="1.4" />
      {/* 門洞裡：深色，底下一塊稍亮的地面往裡延伸 */}
      <path d={inner} style={{ fill: "var(--quest-doorway)" }} />
      <path d="M10 94 L26 78 H94 L110 94 Z" style={{ fill: "var(--quest-doorway-floor)" }} />
      <path d={`${outer} ${inner}`} fillRule="evenodd" style={{ fill: "var(--quest-stone)" }} stroke={LINE} strokeWidth="2.4" strokeLinejoin="round" />
      <path d={`${joints.join(" ")} M1 64 H10 M110 64 H119`} stroke={LINE} strokeWidth="2" strokeLinecap="round" />
      {/* 拱心石 */}
      <path d="M55 -13.4 L53.5 -24 H66.5 L65 -13.4 Z" style={{ fill: "var(--quest-brick)" }} stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
