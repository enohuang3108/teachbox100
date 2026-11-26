import { useId, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

/**
 * 怪物照貼紙風的可愛怪物畫：
 * - 外框用暖深咖啡（--quest-line）不用純黑，眼睛同色，整組看起來才是同一套
 * - 身體右下一彎暗面、左上一塊反光，有一點厚度
 * - 五官放低、靠近，臉才可愛；腳下一塊地影把怪物放在地上
 * 外框的畫法：先整隻加粗描邊畫一次，再原樣疊一次蓋掉內部的線，只留外輪廓。
 * 最後一隻固定是戴皇冠的大怪，其他依序輪替。
 */
const BODIES = [Slime, Goblin, Horned, Puffball, Cyclops] as const;

export function Monster({
  index,
  total,
  className,
  onAnimationEnd,
}: {
  index: number;
  total: number;
  className?: string;
  onAnimationEnd?: () => void;
}) {
  const id = useId().replace(/:/g, "");
  const Body = index === total - 1 ? Boss : BODIES[index % BODIES.length];
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden
      className={cn("overflow-visible", className)}
      onAnimationEnd={onAnimationEnd}
    >
      <ellipse cx="60" cy="111" rx="38" ry="5" fill={LINE} fillOpacity={0.14} />
      <g className="quest-idle">
        <g stroke={LINE} strokeWidth={10} strokeLinejoin="round">
          <Body id={`${id}o`} />
        </g>
        <Body id={id} />
      </g>
    </svg>
  );
}

const PAPER = "var(--paper)";
const LINE = "var(--quest-line)";
const tone = (name: string): CSSProperties => ({ fill: `var(--quest-${name})` });

/** 一塊身體：底色、右下暗面（同形狀往左上錯開一點蓋回去，留下一彎影子） */
function Blob({ d, color, id }: { d: string; color: string; id: string }) {
  return (
    <>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} style={tone(color)} />
      <path d={d} fill={LINE} fillOpacity={0.22} />
      {/* 裁切掛在外層：掛在位移的那層上，裁切範圍會跟著一起位移 */}
      <g clipPath={`url(#${id})`}>
        <path d={d} style={tone(color)} transform="translate(-4 -6)" />
      </g>
    </>
  );
}

function Eye({ x, y, rx = 4.2, ry = 5.6 }: { x: number; y: number; rx?: number; ry?: number }) {
  return (
    <>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={LINE} />
      <circle cx={x + rx * 0.3} cy={y - ry * 0.38} r={rx * 0.38} fill={PAPER} />
    </>
  );
}

function Cheeks({ y, x1, x2 }: { y: number; x1: number; x2: number }) {
  return (
    <>
      <ellipse cx={x1} cy={y} rx="6" ry="3.4" style={tone("blush")} />
      <ellipse cx={x2} cy={y} rx="6" ry="3.4" style={tone("blush")} />
    </>
  );
}

function Shine({ x, y, rx = 8, ry = 4.5, angle = -40 }: { x: number; y: number; rx?: number; ry?: number; angle?: number }) {
  return (
    <ellipse
      cx={x}
      cy={y}
      rx={rx}
      ry={ry}
      transform={`rotate(${angle} ${x} ${y})`}
      fill={PAPER}
      fillOpacity={0.55}
    />
  );
}

function Slime({ id }: { id: string }) {
  return (
    <g>
      {/* 麻糬形：頂部圓、底部軟軟攤開帶兩個小波浪 */}
      <Blob
        id={id}
        color="slime"
        d="M24 108 C12 108 11 98 15 90 C15 56 32 34 60 34 C88 34 105 56 105 90 C109 98 108 108 96 108 C89 108 87 104 79 104 C71 104 69 108 60 108 C51 108 49 104 41 104 C33 104 31 108 24 108 Z"
      />
      <Shine x={38} y={54} rx={10} ry={5} />
      <circle cx="49" cy="47" r="2.6" fill={PAPER} fillOpacity={0.6} />
      <Eye x={48} y={78} />
      <Eye x={72} y={78} />
      <Cheeks y={87} x1={37} x2={83} />
      <path d="M55 85 Q57.5 88 60 85 Q62.5 88 65 85" fill="none" stroke={LINE} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function Goblin({ id }: { id: string }) {
  return (
    <g>
      {/* 大耳朵往兩側下垂，裡面一塊淺色 */}
      <path d="M32 60 C20 58 9 52 2 44 C4 60 14 72 32 74 Z" style={tone("goblin")} />
      <path d="M88 60 C100 58 111 52 118 44 C116 60 106 72 88 74 Z" style={tone("goblin")} />
      <path d="M29 63 C21 62 14 58 10 54 C13 63 20 68 29 69 Z" style={tone("blush")} />
      <path d="M91 63 C99 62 106 58 110 54 C107 63 100 68 91 69 Z" style={tone("blush")} />
      {/* 小身體穿一件磚紅色短衣 */}
      <rect x="47" y="100" width="10" height="10" rx="4" style={tone("goblin")} />
      <rect x="63" y="100" width="10" height="10" rx="4" style={tone("goblin")} />
      <Blob id={`${id}b`} color="tunic" d="M44 86 L76 86 C82 94 84 104 76 104 L44 104 C36 104 38 94 44 86 Z" />
      <Blob
        id={id}
        color="goblin"
        d="M60 30 C82 30 95 44 95 62 C95 80 81 91 60 91 C39 91 25 80 25 62 C25 44 38 30 60 30 Z"
      />
      {/* 頭頂一撮毛 */}
      <path d="M55 31 C54 24 57 20 61 18 M60 31 C61 25 65 22 69 22" fill="none" stroke={LINE} strokeWidth="2.6" strokeLinecap="round" />
      <Shine x={40} y={42} />
      <Eye x={47} y={64} rx={4.6} ry={6} />
      <Eye x={73} y={64} rx={4.6} ry={6} />
      <ellipse cx="60" cy="72" rx="4.5" ry="3.2" fill={LINE} fillOpacity={0.25} />
      <Cheeks y={74} x1={36} x2={84} />
      <path d="M50 79 Q60 85 70 79" fill="none" stroke={LINE} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M63 80.5 L66 75.5 L68.5 80 Z" fill={PAPER} stroke={LINE} strokeWidth="1.2" strokeLinejoin="round" />
    </g>
  );
}

function Horned({ id }: { id: string }) {
  return (
    <g>
      {/* 奶油色彎角 */}
      <path d="M40 44 C30 38 27 26 33 16 C36 27 43 33 50 36 Z" style={tone("horn")} />
      <path d="M80 44 C90 38 93 26 87 16 C84 27 77 33 70 36 Z" style={tone("horn")} />
      {/* 舉起來的小手 */}
      <path d="M24 74 C16 70 12 62 14 56 C20 58 26 64 28 70 Z" style={tone("horned")} />
      <path d="M96 74 C104 70 108 62 106 56 C100 58 94 64 92 70 Z" style={tone("horned")} />
      <rect x="42" y="100" width="12" height="10" rx="5" style={tone("horned")} />
      <rect x="66" y="100" width="12" height="10" rx="5" style={tone("horned")} />
      <Blob
        id={id}
        color="horned"
        d="M60 32 C86 32 100 52 100 76 C100 98 84 106 60 106 C36 106 20 98 20 76 C20 52 34 32 60 32 Z"
      />
      <ellipse cx="60" cy="92" rx="22" ry="12" fill={PAPER} fillOpacity={0.45} />
      <Shine x={38} y={46} />
      <Eye x={48} y={66} />
      <Eye x={72} y={66} />
      <Cheeks y={75} x1={38} x2={82} />
      <path d="M52 76 Q60 86 68 76 Z" fill={LINE} />
      <path d="M54 77 L56 80.5 L58 77.5 Z M62 77.5 L64 80.5 L66 77 Z" fill={PAPER} />
    </g>
  );
}

function Puffball({ id }: { id: string }) {
  // 一圈蓬蓬的毛，13 團
  const tufts = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 13) * Math.PI * 2 - Math.PI / 2;
    return `M${60 + Math.cos(a) * 36} ${70 + Math.sin(a) * 34} m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0`;
  });
  return (
    <g>
      <rect x="44" y="100" width="11" height="10" rx="5" style={tone("puff")} />
      <rect x="65" y="100" width="11" height="10" rx="5" style={tone("puff")} />
      <Blob id={id} color="puff" d={`M60 36 a36 34 0 1 0 0.01 0 Z ${tufts.join(" ")}`} />
      <Shine x={38} y={44} />
      <Eye x={48} y={70} rx={5} ry={6.4} />
      <Eye x={72} y={70} rx={5} ry={6.4} />
      <Cheeks y={80} x1={37} x2={83} />
      <ellipse cx="60" cy="82" rx="3.4" ry="4" fill={LINE} />
    </g>
  );
}

function Cyclops({ id }: { id: string }) {
  return (
    <g>
      {/* 兩根觸角 */}
      <path d="M46 34 C44 26 40 20 34 17 M74 34 C76 26 80 20 86 17" fill="none" stroke={LINE} strokeWidth="3" strokeLinecap="round" />
      <circle cx="33" cy="16" r="5" style={tone("horn")} />
      <circle cx="87" cy="16" r="5" style={tone("horn")} />
      <rect x="43" y="100" width="12" height="10" rx="5" style={tone("cyclops")} />
      <rect x="65" y="100" width="12" height="10" rx="5" style={tone("cyclops")} />
      <Blob
        id={id}
        color="cyclops"
        d="M60 30 C84 30 96 46 96 68 L96 88 C96 102 86 106 60 106 C34 106 24 102 24 88 L24 68 C24 46 36 30 60 30 Z"
      />
      <Shine x={38} y={44} />
      {/* 一顆大眼睛：紙色眼白、深色瞳孔 */}
      <circle cx="60" cy="62" r="15" fill={PAPER} />
      <circle cx="61" cy="64" r="8" fill={LINE} />
      <circle cx="64" cy="60" r="3" fill={PAPER} />
      <Cheeks y={82} x1={38} x2={82} />
      <path d="M50 86 Q60 93 70 86" fill="none" stroke={LINE} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M53 87.6 L55.5 91.6 L58 88.9 Z" fill={PAPER} />
    </g>
  );
}

function Boss({ id }: { id: string }) {
  return (
    <g>
      <path d="M38 30 L42 10 L52 22 L60 4 L68 22 L78 10 L82 30 Z" style={tone("crown")} />
      <circle cx="60" cy="20" r="3" style={tone("blush")} />
      <path d="M18 80 C8 76 4 66 7 58 C14 62 20 70 22 76 Z" style={tone("boss")} />
      <path d="M102 80 C112 76 116 66 113 58 C106 62 100 70 98 76 Z" style={tone("boss")} />
      <Blob
        id={id}
        color="boss"
        d="M60 26 C92 26 108 50 108 78 C108 102 90 110 60 110 C30 110 12 102 12 78 C12 50 28 26 60 26 Z"
      />
      <ellipse cx="60" cy="96" rx="28" ry="12" fill={PAPER} fillOpacity={0.14} />
      <Shine x={34} y={42} rx={10} ry={5} angle={-35} />
      {/* 皺眉的大怪：眉毛往中間壓 */}
      <path d="M36 54 L52 60 M84 54 L68 60" stroke={LINE} strokeWidth="4" strokeLinecap="round" />
      <circle cx="46" cy="68" r="7.5" fill={PAPER} />
      <circle cx="74" cy="68" r="7.5" fill={PAPER} />
      <circle cx="47.5" cy="69" r="3.6" fill={LINE} />
      <circle cx="72.5" cy="69" r="3.6" fill={LINE} />
      <path d="M42 82 Q60 96 78 82 Z" fill={LINE} />
      <path d="M46 83.5 L49.5 89.5 L53 85.8 Z M67 85.8 L70.5 89.5 L74 83.5 Z" fill={PAPER} />
    </g>
  );
}
