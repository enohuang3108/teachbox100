import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * 怪物照手遊的 2.5D 貼紙風畫，但只用平面色塊、不用漸層，跟全站的紙感一致：
 * - 外框用自己主色的深色，不是整組同一條咖啡色，看起來比較軟、像果凍
 * - 身體三層色：右下一彎暗面、主色、中間偏左上一塊亮的核心；底部一條地板反光
 * - 一塊大高光加一顆小點，右緣一道細亮邊
 * - 五官放低、靠近，臉才可愛；腳下一塊地影把怪物放在地上
 * 外框的畫法：先整隻加粗描邊畫一次，再原樣疊一次蓋掉內部的線，只留外輪廓。
 * 最後一隻固定是戴皇冠的大怪，其他依序輪替。配色在 globals.css 的 --quest-*。
 */

type Body = (props: { id: string; outline?: boolean }) => ReactNode;
/** still：斧頭這類拄在地上的東西不能跟著整隻浮動，改由身體自己做待命動作 */
type Def = { color: string; Body: Body; edge?: string; still?: boolean };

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
  const { color, Body, edge: outline = edge(color), still } = index === total - 1 ? BOSS : MONSTERS[index % MONSTERS.length];
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden
      className={cn("overflow-visible", className)}
      // 身體裡的手、眼睛也有動畫，只認自己這層的（被打飛）
      onAnimationEnd={(event) => event.target === event.currentTarget && onAnimationEnd?.()}
    >
      <ellipse cx="60" cy="111" rx="38" ry="5" fill={LINE} fillOpacity={0.14} />
      <g className={still ? undefined : "quest-idle"}>
        <g stroke={outline} strokeWidth={9} strokeLinejoin="round">
          <Body id={`${id}o`} outline />
        </g>
        <Body id={id} />
      </g>
    </svg>
  );
}

const PAPER = "var(--paper)";
const LINE = "var(--quest-line)";
const base = (c: string) => `var(--quest-${c})`;
const dark = (c: string, ink = 20) => `color-mix(in oklab, var(--quest-${c}), var(--ink) ${ink}%)`;
const light = (c: string, paper = 40) => `color-mix(in oklab, var(--quest-${c}), var(--paper) ${paper}%)`;
const edge = (c: string) => dark(c, 55);

/**
 * 一塊有體積的身體：
 * 整塊先塗暗色，主色往左上錯開蓋回去，右下留一彎暗面；
 * 再以 core 為中心縮小一份亮色當核心；glow 是暗面裡的地板反光。
 */
function Blob({
  d,
  c,
  id,
  core = [52, 56],
  glow,
  ink,
}: {
  d: string;
  c: string;
  id: string;
  core?: [number, number];
  glow?: [number, number, number, number];
  ink?: boolean;
}) {
  const [x, y] = core;
  return (
    <>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} fill={dark(c)} />
      {/* 裁切掛在外層：掛在位移的那層上，裁切範圍會跟著一起位移 */}
      <g clipPath={`url(#${id})`}>
        <path d={d} fill={base(c)} transform="translate(-3 -7)" />
        <path d={d} fill={light(c, 22)} transform={`translate(${x} ${y}) scale(0.62) translate(${-x} ${-y})`} />
        {glow && <ellipse cx={glow[0]} cy={glow[1]} rx={glow[2]} ry={glow[3]} fill={light(c, 45)} />}
      </g>
      {ink && <Ink d={d} />}
    </>
  );
}

/** 零件之間的內線：粗卡通風的怪物（獸人）每塊都描一圈，部件才分得開 */
function Ink({ d }: { d: string }) {
  return <path d={d} fill="none" stroke={LINE} strokeWidth="3" strokeLinejoin="round" />;
}

/** 單色的小零件（耳朵、腳、手）：主色加一彎暗面，不做核心 */
function Part({ d, c, id, ink }: { d: string; c: string; id: string; ink?: boolean }) {
  return (
    <>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} fill={dark(c)} />
      <g clipPath={`url(#${id})`}>
        <path d={d} fill={base(c)} transform="translate(-2 -4)" />
      </g>
      {ink && <Ink d={d} />}
    </>
  );
}

/** 左右對稱的零件：畫一邊，另一邊用鏡像 */
function Pair({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <g transform="matrix(-1 0 0 1 120 0)">{children}</g>
    </>
  );
}

function Eye({ x, y, rx = 4.2, ry = 5.6 }: { x: number; y: number; rx?: number; ry?: number }) {
  return (
    <>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={LINE} />
      <circle cx={x + rx * 0.3} cy={y - ry * 0.38} r={rx * 0.4} fill={PAPER} />
      <circle cx={x - rx * 0.35} cy={y + ry * 0.4} r={rx * 0.16} fill={PAPER} />
    </>
  );
}

function Cheeks({ y, x1, x2 }: { y: number; x1: number; x2: number }) {
  return (
    <>
      <ellipse cx={x1} cy={y} rx="6" ry="3.4" style={{ fill: base("blush") }} fillOpacity={0.85} />
      <ellipse cx={x2} cy={y} rx="6" ry="3.4" style={{ fill: base("blush") }} fillOpacity={0.85} />
    </>
  );
}

/** 一塊大高光加一顆小點 */
function Shine({ x, y, rx = 9, ry = 5, angle = -40 }: { x: number; y: number; rx?: number; ry?: number; angle?: number }) {
  return (
    <>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${angle} ${x} ${y})`} fill={PAPER} fillOpacity={0.85} />
      <circle cx={x + rx * 1.15} cy={y - ry * 0.9} r={ry * 0.42} fill={PAPER} fillOpacity={0.85} />
    </>
  );
}

/** 右緣的細亮邊 */
function Rim({ d }: { d: string }) {
  return <path d={d} fill="none" stroke={PAPER} strokeOpacity={0.55} strokeWidth="2.4" strokeLinecap="round" />;
}

const smile = (x: number, y: number, w = 5) => `M${x - w} ${y} Q${x - w / 2} ${y + 3} ${x} ${y} Q${x + w / 2} ${y + 3} ${x + w} ${y}`;
function Mouth({ d, width = 2.4 }: { d: string; width?: number }) {
  return <path d={d} fill="none" stroke={LINE} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
}

/* ───────────── 01 史萊姆 ───────────── */
function Slime({ id }: { id: string }) {
  return (
    <g>
      {/* 麻糬形：頂部圓、底部軟軟攤開帶兩個小波浪 */}
      <Blob
        id={id}
        c="slime"
        core={[54, 66]}
        glow={[60, 102, 28, 3.6]}
        d="M24 108 C12 108 11 98 15 90 C15 56 32 34 60 34 C88 34 105 56 105 90 C109 98 108 108 96 108 C89 108 87 104 79 104 C71 104 69 108 60 108 C51 108 49 104 41 104 C33 104 31 108 24 108 Z"
      />
      <Shine x={36} y={56} rx={11} ry={6} />
      <Rim d="M92 62 C96 70 98 78 98 86" />
      <Eye x={48} y={78} />
      <Eye x={72} y={78} />
      <Cheeks y={87} x1={37} x2={83} />
      <Mouth d={smile(60, 85)} />
    </g>
  );
}

/* ───────────── 02 哥布林 ───────────── */
function Goblin({ id }: { id: string }) {
  return (
    <g>
      <Pair>
        {/* 大耳朵往兩側下垂，裡面一塊粉色 */}
        <Part id={`${id}e`} c="goblin" d="M32 60 C20 58 9 52 2 44 C4 60 14 72 32 74 Z" />
        <path d="M29 63 C21 62 14 58 10 54 C13 63 20 68 29 69 Z" style={{ fill: base("blush") }} />
        <Part id={`${id}f`} c="goblin" d="M47 100 H57 V106 C57 109 55 110 52 110 C49 110 47 109 47 106 Z" />
      </Pair>
      <Blob id={`${id}b`} c="tunic" core={[56, 92]} d="M44 86 L76 86 C82 94 84 104 76 104 L44 104 C36 104 38 94 44 86 Z" />
      <Blob
        id={id}
        c="goblin"
        core={[52, 56]}
        glow={[62, 86, 18, 2.6]}
        d="M60 30 C82 30 95 44 95 62 C95 80 81 91 60 91 C39 91 25 80 25 62 C25 44 38 30 60 30 Z"
      />
      {/* 頭頂一撮毛 */}
      <path d="M55 31 C54 24 57 20 61 18 M60 31 C61 25 65 22 69 22" fill="none" stroke={edge("goblin")} strokeWidth="2.6" strokeLinecap="round" />
      <Shine x={39} y={44} />
      <Rim d="M85 50 C89 56 90 62 89 68" />
      <Eye x={47} y={64} rx={4.6} ry={6} />
      <Eye x={73} y={64} rx={4.6} ry={6} />
      <ellipse cx="60" cy="72" rx="4.5" ry="3.2" fill={dark("goblin", 30)} />
      <Cheeks y={74} x1={36} x2={84} />
      <Mouth d="M50 79 Q60 85 70 79" width={2.6} />
      <path d="M63 80.5 L66 75.5 L68.5 80 Z" fill={PAPER} />
    </g>
  );
}

/* ───────────── 03 小惡魔 ───────────── */
function Horned({ id }: { id: string }) {
  return (
    <g>
      <Pair>
        <Part id={`${id}h`} c="horn" d="M40 44 C30 38 27 26 33 16 C36 27 43 33 50 36 Z" />
        {/* 舉起來的小手 */}
        <Part id={`${id}a`} c="horned" d="M24 74 C16 70 12 62 14 56 C20 58 26 64 28 70 Z" />
        <Part id={`${id}f`} c="horned" d="M42 100 H54 V105 C54 109 51 110 48 110 C45 110 42 109 42 105 Z" />
      </Pair>
      <Blob
        id={id}
        c="horned"
        core={[50, 60]}
        glow={[60, 101, 24, 3]}
        d="M60 32 C86 32 100 52 100 76 C100 98 84 106 60 106 C36 106 20 98 20 76 C20 52 34 32 60 32 Z"
      />
      <ellipse cx="60" cy="90" rx="20" ry="10" fill={light("horned", 55)} />
      <Shine x={37} y={48} />
      <Rim d="M90 56 C95 64 97 72 97 80" />
      <Eye x={48} y={66} />
      <Eye x={72} y={66} />
      <Cheeks y={75} x1={38} x2={82} />
      <path d="M52 76 Q60 86 68 76 Z" fill={LINE} />
      <path d="M54 77 L56 80.5 L58 77.5 Z M62 77.5 L64 80.5 L66 77 Z" fill={PAPER} />
    </g>
  );
}

/* ───────────── 04 毛球 ───────────── */
function Puffball({ id }: { id: string }) {
  // 一圈蓬蓬的毛，13 團
  const tufts = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 13) * Math.PI * 2 - Math.PI / 2;
    return `M${60 + Math.cos(a) * 36} ${70 + Math.sin(a) * 34} m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0`;
  });
  return (
    <g>
      <Pair>
        <Part id={`${id}f`} c="puff" d="M44 100 H55 V105 C55 109 52 110 49.5 110 C47 110 44 109 44 105 Z" />
      </Pair>
      <Blob id={id} c="puff" core={[54, 64]} glow={[60, 104, 20, 2.6]} d={`M60 36 a36 34 0 1 0 0.01 0 Z ${tufts.join(" ")}`} />
      <Shine x={37} y={46} />
      <Eye x={48} y={70} rx={5} ry={6.4} />
      <Eye x={72} y={70} rx={5} ry={6.4} />
      <Cheeks y={80} x1={37} x2={83} />
      <ellipse cx="60" cy="82" rx="3.4" ry="4" fill={LINE} />
    </g>
  );
}

/* ───────────── 05 獨眼怪 ───────────── */
function Cyclops({ id }: { id: string }) {
  return (
    <g>
      {/* 兩根觸角 */}
      <path d="M46 34 C44 26 40 20 34 17 M74 34 C76 26 80 20 86 17" fill="none" stroke={edge("cyclops")} strokeWidth="3" strokeLinecap="round" />
      <Pair>
        <Part id={`${id}t`} c="horn" d="M28 16 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z" />
        <Part id={`${id}f`} c="cyclops" d="M43 100 H55 V105 C55 109 52 110 49 110 C46 110 43 109 43 105 Z" />
      </Pair>
      <Blob
        id={id}
        c="cyclops"
        core={[52, 58]}
        glow={[60, 101, 24, 3]}
        d="M60 30 C84 30 96 46 96 68 L96 88 C96 102 86 106 60 106 C34 106 24 102 24 88 L24 68 C24 46 36 30 60 30 Z"
      />
      <Shine x={37} y={44} />
      <Rim d="M90 52 C93 60 93 70 93 80" />
      {/* 一顆大眼睛：紙色眼白、深色瞳孔 */}
      <circle cx="60" cy="62" r="15" fill={PAPER} />
      <circle cx="61" cy="64" r="8" fill={LINE} />
      <circle cx="64" cy="60" r="3" fill={PAPER} />
      <circle cx="57.5" cy="67" r="1.2" fill={PAPER} />
      <Cheeks y={82} x1={38} x2={82} />
      <Mouth d="M50 86 Q60 93 70 86" width={2.6} />
      <path d="M53 87.6 L55.5 91.6 L58 88.9 Z" fill={PAPER} />
    </g>
  );
}

/* ───────────── 06 幽靈 ───────────── */
function Ghost({ id }: { id: string }) {
  return (
    <g>
      <Pair>
        <Part id={`${id}a`} c="ghost" d="M28 64 C20 64 14 70 14 76 C20 78 26 76 30 72 Z" />
      </Pair>
      {/* 飄在半空：下襬一排波浪，離地一段 */}
      <Blob
        id={id}
        c="ghost"
        core={[52, 56]}
        glow={[60, 93, 24, 2.6]}
        d="M26 60 C26 40 41 26 60 26 C79 26 94 40 94 60 L94 92 Q94 100 88 99 Q84 92 78 98 Q72 104 66 97 Q60 92 54 98 Q48 104 42 97 Q36 92 32 99 Q26 100 26 92 Z"
      />
      <Shine x={38} y={42} />
      <Rim d="M88 50 C91 58 91 70 91 80" />
      <Eye x={48} y={62} rx={4} ry={5.4} />
      <Eye x={72} y={62} rx={4} ry={5.4} />
      <Cheeks y={71} x1={38} x2={82} />
      <ellipse cx="60" cy="73" rx="3.2" ry="4" fill={LINE} />
    </g>
  );
}

/* ───────────── 07 蘑菇 ───────────── */
function Mushroom({ id }: { id: string }) {
  return (
    <g>
      <Pair>
        <Part id={`${id}f`} c="wax" d="M44 102 H56 V106 C56 109 53 110 50 110 C47 110 44 109 44 106 Z" />
      </Pair>
      <Blob
        id={`${id}s`}
        c="wax"
        core={[56, 84]}
        glow={[60, 101, 14, 2.4]}
        d="M40 104 C36 92 38 78 44 68 L76 68 C82 78 84 92 80 104 C79 107 41 107 40 104 Z"
      />
      <Blob
        id={id}
        c="cap"
        core={[50, 46]}
        d="M14 68 C12 42 34 22 60 22 C86 22 108 42 106 68 C106 75 100 77 94 75 C80 70 40 70 26 75 C20 77 14 75 14 68 Z"
      />
      {/* 傘上的白點 */}
      <g fill={light("wax", 30)}>
        <ellipse cx="42" cy="40" rx="7" ry="6" />
        <ellipse cx="72" cy="34" rx="6" ry="5" />
        <ellipse cx="90" cy="54" rx="5" ry="4.4" />
        <ellipse cx="27" cy="60" rx="4" ry="3.6" />
        <ellipse cx="60" cy="56" rx="4.4" ry="3.8" />
      </g>
      <Shine x={30} y={42} rx={6} ry={3.4} />
      <Eye x={52} y={85} rx={3.4} ry={4.6} />
      <Eye x={68} y={85} rx={3.4} ry={4.6} />
      <Cheeks y={93} x1={45} x2={75} />
      <Mouth d={smile(60, 92, 3.6)} width={2} />
    </g>
  );
}

/* ───────────── 08 蝙蝠 ───────────── */
function Bat({ id }: { id: string }) {
  return (
    <g>
      <Pair>
        {/* 翅膀：骨架撐開，下緣三個弧 */}
        <Part id={`${id}w`} c="bat" d="M36 60 C26 46 12 42 2 48 C8 54 8 62 6 70 C12 66 18 68 21 74 C24 69 30 69 34 74 Z" />
        <Part id={`${id}e`} c="bat" d="M42 46 L37 24 L54 40 Z" />
        <path d="M42 41 L40 30 L49 39 Z" style={{ fill: base("blush") }} />
        <Part id={`${id}f`} c="bat" d="M48 96 H56 V103 C56 106 54 107 52 107 C50 107 48 106 48 103 Z" />
      </Pair>
      <Blob id={id} c="bat" core={[52, 62]} glow={[60, 96, 16, 2.4]} d="M60 38 a31 30 0 1 0 0.01 0 Z" />
      <ellipse cx="60" cy="84" rx="15" ry="10" fill={light("bat", 50)} />
      <Shine x={42} y={50} rx={7} ry={4} />
      <Eye x={50} y={66} />
      <Eye x={70} y={66} />
      <Cheeks y={74} x1={41} x2={79} />
      <Mouth d={smile(60, 73, 4)} />
      <path d="M54.5 74.6 L56 78.5 L57.5 75.4 Z M62.5 75.4 L64 78.5 L65.5 74.6 Z" fill={PAPER} />
    </g>
  );
}

/* ───────────── 09 火焰精靈 ───────────── */
function Flame({ id }: { id: string }) {
  return (
    <g>
      <Blob
        id={id}
        c="flame"
        core={[58, 80]}
        glow={[60, 102, 20, 2.6]}
        d="M60 106 C36 106 24 92 24 76 C24 60 34 50 40 38 C42 48 46 52 50 52 C48 40 52 26 62 12 C64 28 72 34 78 42 C80 36 82 32 86 28 C92 44 96 58 96 76 C96 94 84 106 60 106 Z"
      />
      {/* 內焰：黃色，臉畫在這裡 */}
      <path d="M60 100 C45 100 38 92 38 83 C38 73 46 69 51 60 C55 68 61 67 66 62 C73 71 82 75 82 85 C82 94 74 100 60 100 Z" fill={light("crown", 30)} />
      <Shine x={38} y={66} rx={6} ry={3.4} angle={-60} />
      <Eye x={51} y={82} rx={3.8} ry={5} />
      <Eye x={69} y={82} rx={3.8} ry={5} />
      <Cheeks y={90} x1={44} x2={76} />
      <Mouth d={smile(60, 89, 4)} width={2.2} />
    </g>
  );
}

/* ───────────── 10 石頭人 ───────────── */
function Golem({ id }: { id: string }) {
  return (
    <g>
      <Pair>
        {/* 大石頭拳 */}
        <Part id={`${id}h`} c="rock" d="M6 82 C6 72 14 68 22 70 C30 72 32 80 30 88 C28 96 18 98 12 94 C8 92 6 88 6 82 Z" />
        <Part id={`${id}f`} c="rock" d="M38 98 H56 V105 C56 109 53 110 47 110 C41 110 38 109 38 105 Z" />
      </Pair>
      <Blob
        id={id}
        c="rock"
        core={[52, 58]}
        glow={[60, 99, 24, 2.6]}
        d="M30 102 C22 102 20 96 22 86 L26 54 C27 42 36 34 48 33 L74 32 C86 32 94 40 95 52 L99 86 C101 98 98 102 90 102 Z"
      />
      {/* 頭頂長了一片苔蘚 */}
      <path d="M36 38 C42 28 56 26 64 30 C72 26 84 30 88 40 C80 38 76 44 68 40 C62 46 54 44 50 40 C44 44 38 42 36 38 Z" fill={base("goblin")} />
      <path d="M44 33 C50 29 56 29 60 31" fill="none" stroke={PAPER} strokeOpacity={0.6} strokeWidth="2.2" strokeLinecap="round" />
      {/* 裂縫 */}
      <path d="M32 62 L38 67 L35 73 M86 76 L81 80 L84 86" fill="none" stroke={dark("rock", 40)} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <Rim d="M92 56 L95 74" />
      <path d="M42 60 L54 63 M78 60 L66 63" stroke={LINE} strokeWidth="3" strokeLinecap="round" />
      <Eye x={49} y={70} rx={3.8} ry={4.8} />
      <Eye x={71} y={70} rx={3.8} ry={4.8} />
      <Cheeks y={79} x1={40} x2={80} />
      <Mouth d="M54 84 H66" width={2.6} />
    </g>
  );
}

/* ───────────── 11 章魚 ───────────── */
function Octopus({ id }: { id: string }) {
  return (
    <g>
      <Pair>
        <Part id={`${id}a`} c="coral" d="M36 78 C32 92 22 98 12 96 C12 104 28 108 40 96 C44 92 46 86 46 82 Z" />
        <Part id={`${id}b`} c="coral" d="M46 82 C46 96 42 104 36 108 C44 112 56 104 57 88 Z" />
        <g fill={light("coral", 45)}>
          <circle cx="22" cy="100" r="1.8" />
          <circle cx="30" cy="99" r="1.8" />
          <circle cx="45" cy="102" r="1.8" />
        </g>
      </Pair>
      <Part id={`${id}c`} c="coral" d="M54 84 H66 C68 96 66 104 60 110 C54 104 52 96 54 84 Z" />
      <Blob
        id={id}
        c="coral"
        core={[52, 52]}
        glow={[60, 84, 20, 2.4]}
        d="M60 22 C84 22 96 38 96 58 C96 74 88 88 60 88 C32 88 24 74 24 58 C24 38 36 22 60 22 Z"
      />
      <Shine x={38} y={40} />
      <Rim d="M89 44 C93 52 93 62 91 70" />
      <Eye x={48} y={64} />
      <Eye x={72} y={64} />
      <Cheeks y={73} x1={37} x2={83} />
      <ellipse cx="60" cy="75" rx="3.6" ry="3" fill={dark("coral", 45)} />
    </g>
  );
}

/* ───────────── 12 寶箱怪 ───────────── */
function Mimic({ id }: { id: string }) {
  return (
    <g>
      {/* 張開的嘴：上下兩排牙、伸出舌頭 */}
      <path d="M22 54 H98 V72 H22 Z" fill={LINE} />
      <path d="M32 58 L36 66 L40 58 Z M50 58 L54 66 L58 58 Z M62 58 L66 66 L70 58 Z M80 58 L84 66 L88 58 Z" fill={PAPER} />
      <path d="M40 72 L44 66 L48 72 Z M72 72 L76 66 L80 72 Z" fill={PAPER} />
      <Part id={`${id}t`} c="blush" d="M54 66 C54 76 56 86 64 88 C72 90 74 82 70 74 C68 70 66 68 66 66 Z" />
      <Blob
        id={`${id}b`}
        c="wood"
        core={[54, 86]}
        glow={[60, 103, 26, 2.2]}
        d="M22 70 H98 V100 C98 104 96 106 92 106 H28 C24 106 22 104 22 100 Z"
      />
      <Blob id={id} c="wood" core={[52, 42]} d="M20 56 C18 38 34 26 60 26 C86 26 102 38 100 56 Z" />
      {/* 金色包角、扣鎖 */}
      <g fill={base("crown")}>
        <path d="M30 70 H38 V106 H30 Z M82 70 H90 V106 H82 Z" />
        <path d="M30 29 C32 28 36 27 38 27 V56 H30 Z M82 27 C84 27 88 28 90 29 V56 H82 Z" />
      </g>
      <Part id={`${id}l`} c="crown" d="M53 72 H67 V82 C67 85 65 87 60 87 C55 87 53 85 53 82 Z" />
      <circle cx="60" cy="78.5" r="2" fill={LINE} />
      <Shine x={32} y={38} rx={6} ry={3.2} />
      <Eye x={49} y={42} rx={4} ry={5.2} />
      <Eye x={71} y={42} rx={4} ry={5.2} />
    </g>
  );
}

/* ───────────── 13 布丁 ───────────── */
function Pudding({ id }: { id: string }) {
  return (
    <g>
      <Blob
        id={id}
        c="pudding"
        core={[52, 72]}
        glow={[60, 101, 26, 2.6]}
        d="M30 106 C24 106 22 102 24 96 L34 50 C35 44 40 40 46 40 L74 40 C80 40 85 44 86 50 L96 96 C98 102 96 106 90 106 Z"
      />
      {/* 頂上的焦糖往下滴 */}
      <Part
        id={`${id}c`}
        c="wood"
        d="M33 54 L34 50 C35 44 40 40 46 40 L74 40 C80 40 85 44 86 50 L87 54 C85 60 81 58 79 55 C77 62 72 66 70 57 C66 59 61 58 58 55 C55 64 49 64 48 57 C44 59 38 62 33 54 Z"
      />
      {/* 櫻桃 */}
      <path d="M62 30 C64 22 70 18 76 16" fill="none" stroke={edge("tunic")} strokeWidth="2.4" strokeLinecap="round" />
      <Part id={`${id}r`} c="cap" d="M51 32 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 Z" />
      <circle cx="56.5" cy="28.5" r="2.2" fill={PAPER} fillOpacity={0.85} />
      <Shine x={36} y={70} rx={6} ry={3.4} angle={-70} />
      <Rim d="M86 66 L91 88" />
      <Eye x={50} y={78} />
      <Eye x={70} y={78} />
      <Cheeks y={87} x1={40} x2={80} />
      <Mouth d={smile(60, 86, 4)} />
    </g>
  );
}

/* ───────────── 14 黏液怪 ───────────── */
function Goo({ id }: { id: string }) {
  return (
    <g>
      {/* 往下融化：身體兩側掛著滴，底部攤成一灘 */}
      <Blob
        id={id}
        c="goo"
        core={[54, 64]}
        glow={[60, 104, 34, 2.8]}
        d="M14 108 C12 100 22 100 26 94 C24 76 28 52 44 40 C54 33 66 33 76 40 C92 52 96 76 94 94 C98 100 108 100 106 108 Z"
      />
      <path d="M30 80 C29 86 30 92 32 94 C34 92 35 86 34 80 Z M84 70 C83 78 84 86 86 88 C88 86 89 78 88 70 Z" fill={dark("goo", 18)} />
      <Shine x={42} y={48} />
      <Rim d="M84 52 C88 58 90 64 90 72" />
      {/* 一大一小的眼睛 */}
      <Eye x={47} y={68} rx={5.4} ry={7} />
      <Eye x={71} y={70} rx={4} ry={5.2} />
      <Cheeks y={80} x1={38} x2={82} />
      <path d="M52 82 Q60 90 68 82 Z" fill={LINE} />
      <path d="M57 85.5 C57 90 61 91 62 87 Z" style={{ fill: base("blush") }} />
    </g>
  );
}

/* ───────────── 15 小恐龍 ───────────── */
function Dino({ id }: { id: string }) {
  return (
    <g>
      {/* 背上的刺、往右甩的尾巴 */}
      <Part id={`${id}s1`} c="horn" d="M44 38 L46 22 L57 33 Z" />
      <Part id={`${id}s2`} c="horn" d="M56 32 L63 16 L70 32 Z" />
      <Part id={`${id}s3`} c="horn" d="M69 33 L78 20 L81 39 Z" />
      <Part id={`${id}t`} c="dino" d="M86 86 C98 90 108 86 116 76 C118 92 106 104 86 104 Z" />
      <Pair>
        <Part id={`${id}a`} c="dino" d="M30 72 C24 74 20 80 22 86 C26 86 30 82 32 78 Z" />
        <Part id={`${id}f`} c="dino" d="M40 98 H54 V105 C54 109 51 110 47 110 C43 110 40 109 40 105 Z" />
      </Pair>
      <Blob
        id={id}
        c="dino"
        core={[52, 56]}
        glow={[60, 102, 22, 2.6]}
        d="M60 30 C80 30 92 44 92 64 C94 88 86 106 60 106 C34 106 26 88 28 64 C28 44 40 30 60 30 Z"
      />
      <ellipse cx="60" cy="88" rx="17" ry="13" fill={light("horn", 25)} />
      <path d="M46 84 H74 M48 92 H72" stroke={dark("horn", 25)} strokeWidth="1.6" strokeLinecap="round" />
      <Shine x={39} y={44} />
      <Rim d="M86 48 C89 54 90 60 90 66" />
      <Eye x={49} y={60} />
      <Eye x={71} y={60} />
      <Cheeks y={69} x1={39} x2={81} />
      <Mouth d="M50 70 Q60 77 70 70" width={2.6} />
      <path d="M53 71.4 L55 75 L57 72.6 Z M63 72.6 L65 75 L67 71.4 Z" fill={PAPER} />
    </g>
  );
}

/* ───────────── 16 雪怪 ───────────── */
function Yeti({ id }: { id: string }) {
  return (
    <g>
      <Pair>
        <Part id={`${id}h`} c="horn" d="M36 40 C26 38 20 30 22 20 C28 28 36 30 44 30 Z" />
        <Part id={`${id}a`} c="snow" d="M24 62 C14 66 10 78 12 90 C18 92 24 88 26 80 Z" />
      </Pair>
      {/* 下襬一圈鋸齒狀的毛 */}
      <Blob
        id={id}
        c="snow"
        core={[52, 58]}
        glow={[60, 99, 24, 2.4]}
        d="M60 24 C84 24 98 42 98 68 L100 100 L92 96 L86 104 L78 98 L70 106 L62 98 L54 106 L46 98 L38 104 L32 96 L20 100 L22 68 C22 42 36 24 60 24 Z"
      />
      {/* 藍色的臉 */}
      <Part id={`${id}m`} c="slime" d="M60 48 C74 48 82 56 82 66 C82 78 72 84 60 84 C48 84 38 78 38 66 C38 56 46 48 60 48 Z" />
      <path d="M60 51 C70 51 77 57 78 64 C72 58 66 56 60 56 C54 56 48 58 42 64 C43 57 50 51 60 51 Z" fill={light("slime", 30)} />
      <Shine x={36} y={40} />
      <Eye x={51} y={66} rx={3.8} ry={5} />
      <Eye x={69} y={66} rx={3.8} ry={5} />
      <Mouth d="M53 76 Q60 80 67 76" />
      <path d="M54.5 76.6 L56 73 L57.5 77.6 Z M62.5 77.6 L64 73 L65.5 76.6 Z" fill={PAPER} />
      <Cheeks y={74} x1={44} x2={76} />
    </g>
  );
}

/* ───────────── 17 蠟燭怪 ───────────── */
function Candle({ id }: { id: string }) {
  return (
    <g>
      {/* 燭台 */}
      <Part id={`${id}p`} c="crown" d="M16 104 C16 98 30 96 60 96 C90 96 104 98 104 104 C104 109 90 110 60 110 C30 110 16 109 16 104 Z" />
      <Blob
        id={id}
        c="wax"
        core={[54, 70]}
        glow={[60, 98, 20, 2.2]}
        d="M36 100 C32 100 32 96 32 92 L32 50 C32 46 34 44 38 44 L82 44 C86 44 88 46 88 50 L88 92 C88 96 88 100 84 100 Z"
      />
      {/* 頂上融化往下流的蠟 */}
      <path
        d="M32 52 C32 46 34 44 38 44 H82 C86 44 88 46 88 52 C86 56 84 56 83 53 V62 C83 66 78 66 78 62 V54 C74 56 70 54 67 52 C63 54 59 53 57 51 C54 60 47 60 47 53 C43 56 36 58 32 52 Z"
        fill={light("wax", 50)}
      />
      {/* 燭芯與火 */}
      <path d="M60 44 V36" stroke={LINE} strokeWidth="2.4" strokeLinecap="round" />
      <g className="quest-flame">
        <Part id={`${id}f`} c="crown" d="M60 10 C66 18 69 24 68 30 C67 35 64 38 60 38 C56 38 53 35 52 30 C51 24 55 18 60 10 Z" />
        <path d="M60 22 C63 26 64 29 63 32 C62 34 61 35 60 35 C59 35 58 34 57 32 C56 29 57 26 60 22 Z" fill={light("crown", 60)} />
      </g>
      <Shine x={40} y={62} rx={6} ry={3.2} angle={-70} />
      <Rim d="M85 60 V88" />
      <Eye x={51} y={74} rx={3.8} ry={5} />
      <Eye x={69} y={74} rx={3.8} ry={5} />
      <Cheeks y={83} x1={42} x2={78} />
      <Mouth d={smile(60, 82, 3.6)} width={2.2} />
    </g>
  );
}

/* ───────────── 18 雷雲 ───────────── */
function Cloud({ id }: { id: string }) {
  return (
    <g>
      {/* 雲下面垂一道閃電碰到地面 */}
      <Part id={`${id}z`} c="crown" d="M56 84 L44 100 L55 99 L48 112 L70 92 L59 93 L66 84 Z" />
      <Blob
        id={id}
        c="cloud"
        core={[54, 60]}
        glow={[60, 86, 26, 2.4]}
        d="M22 82 A15 15 0 0 1 26 54 A22 22 0 0 1 58 32 A21 21 0 0 1 90 44 A19 19 0 0 1 98 82 C90 90 30 90 22 82 Z"
      />
      <Shine x={42} y={44} />
      <Rim d="M96 60 C98 66 98 72 96 76" />
      {/* 皺眉 */}
      <path d="M42 56 L52 60 M78 56 L68 60" stroke={LINE} strokeWidth="2.8" strokeLinecap="round" />
      <Eye x={49} y={66} rx={3.8} ry={4.8} />
      <Eye x={71} y={66} rx={3.8} ry={4.8} />
      <Cheeks y={74} x1={38} x2={82} />
      <Mouth d="M54 77 Q60 73 66 77" />
    </g>
  );
}

/* ───────────── 19 蜘蛛 ───────────── */
function Spider({ id }: { id: string }) {
  const leg = "M36 66 C26 56 14 54 6 62 C4 66 6 72 8 74 C12 66 22 64 34 74 Z";
  return (
    <g>
      <Pair>
        {[-24, 0, 24].map((deg, i) => (
          <g key={deg} transform={`rotate(${deg} 60 72)`}>
            <Part id={`${id}l${i}`} c="spider" d={leg} />
          </g>
        ))}
      </Pair>
      <Blob id={id} c="spider" core={[52, 64]} glow={[60, 100, 18, 2.4]} d="M60 42 a32 30 0 1 0 0.01 0 Z" />
      {/* 頭頂一撮毛 */}
      <path d="M54 44 C54 38 57 35 60 34 C62 37 64 40 64 44" fill="none" stroke={edge("spider")} strokeWidth="2.4" strokeLinecap="round" />
      <Shine x={42} y={54} rx={7} ry={4} />
      <Rim d="M86 62 C89 68 90 74 89 80" />
      {/* 兩顆大眼、兩顆小眼 */}
      <circle cx="49" cy="66" r="7.5" fill={PAPER} />
      <circle cx="71" cy="66" r="7.5" fill={PAPER} />
      <Eye x={50} y={67} rx={4} ry={4.8} />
      <Eye x={70} y={67} rx={4} ry={4.8} />
      <circle cx="44" cy="55" r="2.6" fill={PAPER} />
      <circle cx="76" cy="55" r="2.6" fill={PAPER} />
      <circle cx="44.4" cy="55.4" r="1.4" fill={LINE} />
      <circle cx="75.6" cy="55.4" r="1.4" fill={LINE} />
      <Mouth d={smile(60, 77, 3.6)} width={2.2} />
    </g>
  );
}

/* ───────────── 20–22 獨眼黑球 ─────────────
 * 平面剪影風：一顆黑球、一隻大眼、橡皮管似的細手腳，頭上的配件每隻不同。
 * 待命時兩手輪流輕輕擺、眼睛偶爾眨一下。
 * 黑色在深色門洞前會看不見，外框改用紙色，像貼紙的白邊。
 */
function Blot({ outline, hat, angry = false }: { outline?: boolean; hat: ReactNode; angry?: boolean }) {
  // 手腳是線，描邊那一層要把線加粗才會有白邊
  const limb = { fill: "none", stroke: outline ? PAPER : base("blot"), strokeWidth: outline ? 13 : 4.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <g>
      <path d="M52 80 C50 92 46 100 45 108 H37 M68 80 C70 92 73 100 74 108 H82" {...limb} />
      <g className="quest-sway" style={{ transformOrigin: "37px 62px" }}>
        <path d="M37 62 C27 66 22 74 24 85 M24 85 L19 89 M24 85 L22 91 M24 85 L27 90" {...limb} />
      </g>
      <g className="quest-sway [animation-delay:-0.8s]" style={{ transformOrigin: "83px 60px" }}>
        <path d="M83 60 C93 58 98 50 96 41" {...limb} />
        <circle cx="96" cy="40" r="4" fill={outline ? PAPER : base("blot")} />
      </g>
      <circle cx="60" cy="58" r="26" fill={base("blot")} />
      <g className="quest-blink">
        <circle cx="64" cy="54" r="12" fill={PAPER} />
        <circle cx="66.5" cy="55" r="5.6" fill={base("blot")} />
      </g>
      {/* 魔王：上眼皮斜斜壓下來，看起來在瞪人 */}
      {angry && <path d="M50 40 L80 50 L80 38 L50 38 Z" fill={base("blot")} />}
      {hat}
    </g>
  );
}

/** 頭上冒一株嫩芽 */
function BlotSprout({ outline }: { id: string; outline?: boolean }) {
  return (
    <Blot
      outline={outline}
      hat={
        <g>
          <path d="M55 33 C55 28 56 24 58 20" fill="none" stroke={base("goblin")} strokeWidth="3" strokeLinecap="round" />
          <path d="M58 21 C60 13 68 10 75 12 C72 19 65 23 58 21 Z" fill={base("goblin")} />
          <path d="M57 23 C52 16 45 15 40 18 C44 24 51 26 57 23 Z" fill={base("goblin")} />
        </g>
      }
    />
  );
}

/** 戴一頂黃色毛線帽，頂上一顆毛球 */
function BlotBeanie({ id, outline }: { id: string; outline?: boolean }) {
  return (
    <Blot
      outline={outline}
      hat={
        <g transform="rotate(-12 60 34)">
          <Part id={`${id}p`} c="horned" d="M54 14 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z" />
          <Part id={`${id}h`} c="horned" d="M38 40 C38 26 48 18 60 18 C72 18 82 26 82 40 Z" />
          <path d="M36 36 H84 C86 36 87 37 87 39 V43 C87 45 86 46 84 46 H36 C34 46 33 45 33 43 V39 C33 37 34 36 36 36 Z" fill={light("horned", 30)} />
        </g>
      }
    />
  );
}

/** 綁一條藍色頭巾，結尾往後飄 */
function BlotBandana({ id, outline }: { id: string; outline?: boolean }) {
  return (
    <Blot
      outline={outline}
      hat={
        <g>
          <Part id={`${id}t`} c="slime" d="M38 44 C30 44 24 48 20 54 C28 54 32 52 36 50 C32 56 32 62 34 66 C38 60 40 54 41 48 Z" />
          <Part id={`${id}b`} c="slime" d="M35 46 C38 36 48 30 60 30 C72 30 82 36 85 46 C76 41 68 40 60 40 C52 40 44 41 35 46 Z" />
          <circle cx="56" cy="36" r="1.6" fill={PAPER} />
          <circle cx="68" cy="35.5" r="1.6" fill={PAPER} />
          <circle cx="76" cy="39" r="1.4" fill={PAPER} />
        </g>
      }
    />
  );
}

/** 頭上綁一個粉紅蝴蝶結 */
function BlotBow({ id, outline }: { id: string; outline?: boolean }) {
  return (
    <Blot
      outline={outline}
      hat={
        <g transform="rotate(14 74 34)">
          <Part id={`${id}l`} c="blush" d="M74 34 C68 26 60 24 58 30 C56 36 66 40 74 34 Z" />
          <Part id={`${id}r`} c="blush" d="M74 34 C80 26 88 24 90 30 C92 36 82 40 74 34 Z" />
          <circle cx="74" cy="34" r="3.4" fill={dark("blush", 15)} />
        </g>
      }
    />
  );
}

/** 魔王：戴皇冠、瞪人 */
function BlotKing({ id, outline }: { id: string; outline?: boolean }) {
  return (
    <Blot
      outline={outline}
      angry
      hat={
        <g transform="rotate(-8 60 30)">
          <Part id={`${id}c`} c="crown" d="M42 36 L44 16 L53 26 L60 10 L67 26 L76 16 L78 36 Z" />
          <circle cx="60" cy="27" r="2.6" fill={base("cap")} />
        </g>
      }
    />
  );
}

/* ───────────── 獸人 ─────────────
 * 矮壯的獸人雙手拄著一把大斧頭。斧頭拄在地上不動，待命時身體慢慢呼吸、頭跟著點、眼睛偶爾眨。
 */
function Orc({ id }: { id: string }) {
  return (
    <g>
      {/* 斧柄在身體前面、拳頭後面；斧刃靠在地上 */}
      <g className="quest-breathe" style={{ transformOrigin: "60px 108px" }}>
        <Pair>
          <Part ink id={`${id}g`} c="wood" d="M30 96 H50 V104 C50 108 47 110 40 110 C33 110 30 108 30 104 Z" />
        </Pair>
        <Blob ink
          id={`${id}b`}
          c="orc"
          core={[44, 62]}
          d="M12 96 C6 78 10 56 28 46 C40 39 50 37 60 37 C72 37 84 39 94 46 C112 56 114 78 108 96 C102 106 18 106 12 96 Z"
        />
        {/* 肩上一道縫過的舊傷 */}
        <path d="M18 62 L32 70" stroke={base("blush")} strokeWidth="3" strokeLinecap="round" />
        <path d="M21 60 L19 66 M26 63 L24 69 M31 66 L29 72" stroke={base("blush")} strokeWidth="1.8" strokeLinecap="round" />
        <g className="quest-nod" style={{ transformOrigin: "60px 64px" }}>
          {/* 頭頂一撮紫色龐克頭 */}
          <Part ink id={`${id}m`} c="spider" d="M50 24 C50 14 55 7 60 4 C65 7 70 14 70 24 C65 21 55 21 50 24 Z" />
          <Pair>
            <Part ink id={`${id}e`} c="orc" d="M41 38 L30 33 L39 50 Z" />
          </Pair>
          {/* 左耳掛一個金耳環 */}
          <Part ink id={`${id}r`} c="crown" d="M30 42 H36 V49 C36 51 35 52 33 52 C31 52 30 51 30 49 Z" />
          <Blob ink
            id={`${id}h`}
            c="orc"
            core={[54, 38]}
            d="M38 44 C38 27 48 18 60 18 C72 18 82 27 82 44 C82 53 80 59 76 63 C70 69 50 69 44 63 C40 59 38 53 38 44 Z"
          />
          <Shine x={47} y={28} rx={5} ry={3} />
          <g className="quest-blink">
            <Eye x={50} y={47.5} rx={3.4} ry={4} />
            <Eye x={70} y={47.5} rx={3.4} ry={4} />
          </g>
          {/* 粗眉骨往下壓，看起來很臭臉 */}
          <path d="M40 37 C47 36 54 39 60 42.5 C66 39 73 36 80 37 C81 41 78 44 74 44 C68 44 64 45 60 47.5 C56 45 52 44 46 44 C42 44 39 41 40 37 Z" fill={dark("orc", 50)} />
          <ellipse cx="60" cy="52" rx="5.2" ry="3.4" fill={dark("orc", 18)} />
          <circle cx="58" cy="52.6" r="1" fill={LINE} />
          <circle cx="62" cy="52.6" r="1" fill={LINE} />
          {/* 下巴往前戽，兩根獠牙往上翹 */}
          <path d="M47 59 Q60 64 73 59" fill="none" stroke={LINE} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M49.5 60.4 L51.5 52.5 L55 61.4 Z M65 61.4 L68.5 52.5 L70.5 60.4 Z" fill={base("horn")} stroke={LINE} strokeWidth="1.4" strokeLinejoin="round" />
        </g>
        {/* 兩隻粗手臂從肩膀彎到身體前面握斧柄，手腕綁皮護腕 */}
        <Part ink id={`${id}la`} c="orc" d="M22 50 C10 58 8 76 18 86 C28 94 44 90 54 82 L50 72 C42 76 34 74 31 66 C29 58 28 52 22 50 Z" />
        <Part ink id={`${id}ra`} c="orc" d="M98 50 C110 58 112 78 102 90 C92 100 76 98 66 92 L70 82 C78 86 86 84 89 76 C91 66 92 54 98 50 Z" />
        <Part ink id={`${id}lb`} c="wood" d="M14 76 C22 84 34 86 44 82 L48 90 C38 96 22 94 10 84 Z" />
        <Part ink id={`${id}rb`} c="wood" d="M106 80 C98 90 86 92 76 90 L74 98 C86 102 100 98 110 88 Z" />
        <path d="M24 84 L30 90 M30 84 L24 90 M92 90 L98 96 M98 90 L92 96" stroke={dark("wood", 35)} strokeWidth="2" strokeLinecap="round" />
      </g>
      <Part ink id={`${id}x`} c="wood" d="M56 68 H64 V106 H56 Z" />
      <circle cx="60" cy="67" r="4.5" fill={base("rock")} stroke={LINE} strokeWidth="3" />
      {/* 斧刃：一邊大月牙，另一邊一個小勾 */}
      <Part ink id={`${id}k`} c="rock" d="M64 80 C80 74 98 82 104 100 C94 110 76 112 64 106 Z" />
      <path d="M70 107.5 C82 109 94 106 102 100" fill="none" stroke={PAPER} strokeOpacity={0.7} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M57 88 L48 92 L57 98 Z" fill={base("rock")} stroke={LINE} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="76" cy="92" r="3" fill={dark("rock", 30)} />
      <g className="quest-breathe" style={{ transformOrigin: "60px 108px" }}>
        <Part ink id={`${id}f1`} c="orc" d="M49 77 C49 71 54 69 60 69 C66 69 71 71 71 77 C71 83 66 85 60 85 C54 85 49 83 49 77 Z" />
        <Part ink id={`${id}f2`} c="orc" d="M50 91 C50 86 55 84 61 84 C67 84 72 86 72 91 C72 96 67 98 61 98 C55 98 50 96 50 91 Z" />
        <path d="M55 71 V75 M60 70 V74 M65 71 V75 M56 86 V90 M61 85 V89 M66 86 V90" stroke={dark("orc", 35)} strokeWidth="1.6" strokeLinecap="round" />
      </g>
    </g>
  );
}

/* ───────────── 魔王 ───────────── */
function Boss({ id }: { id: string }) {
  return (
    <g>
      <Part id={`${id}c`} c="crown" d="M38 30 L42 10 L52 22 L60 4 L68 22 L78 10 L82 30 Z" />
      <circle cx="60" cy="20" r="3" fill={base("cap")} />
      <circle cx="42" cy="12" r="2" fill={light("crown", 60)} />
      <circle cx="78" cy="12" r="2" fill={light("crown", 60)} />
      <Pair>
        <Part id={`${id}h`} c="horn" d="M24 50 C14 44 10 32 14 22 C18 32 26 38 34 40 Z" />
        <Part id={`${id}a`} c="boss" d="M18 80 C8 76 4 66 7 58 C14 62 20 70 22 76 Z" />
      </Pair>
      <Blob
        id={id}
        c="boss"
        core={[50, 60]}
        glow={[60, 104, 30, 3]}
        d="M60 26 C92 26 108 50 108 78 C108 102 90 110 60 110 C30 110 12 102 12 78 C12 50 28 26 60 26 Z"
      />
      <ellipse cx="60" cy="96" rx="26" ry="10" fill={light("boss", 30)} />
      <Shine x={33} y={44} rx={10} ry={5} angle={-35} />
      <Rim d="M98 56 C103 64 105 72 105 82" />
      {/* 皺眉的大怪：眉毛往中間壓 */}
      <path d="M36 54 L52 60 M84 54 L68 60" stroke={LINE} strokeWidth="4" strokeLinecap="round" />
      <circle cx="46" cy="68" r="7.5" fill={PAPER} />
      <circle cx="74" cy="68" r="7.5" fill={PAPER} />
      <circle cx="47.5" cy="69" r="3.6" fill={LINE} />
      <circle cx="72.5" cy="69" r="3.6" fill={LINE} />
      <circle cx="49" cy="67.4" r="1.2" fill={PAPER} />
      <circle cx="74" cy="67.4" r="1.2" fill={PAPER} />
      <path d="M42 80 Q60 94 78 80 Z" fill={LINE} />
      <path d="M46 81.5 L49.5 87.5 L53 83.8 Z M67 83.8 L70.5 87.5 L74 81.5 Z" fill={PAPER} />
    </g>
  );
}

const CUTE: Def[] = [
  { color: "slime", Body: Slime },
  { color: "goblin", Body: Goblin },
  { color: "horned", Body: Horned },
  { color: "puff", Body: Puffball },
  { color: "cyclops", Body: Cyclops },
  { color: "ghost", Body: Ghost },
  { color: "cap", Body: Mushroom },
  { color: "bat", Body: Bat },
  { color: "flame", Body: Flame },
  { color: "rock", Body: Golem },
  { color: "coral", Body: Octopus },
  { color: "wood", Body: Mimic },
  { color: "pudding", Body: Pudding },
  { color: "goo", Body: Goo },
  { color: "dino", Body: Dino },
  { color: "snow", Body: Yeti },
  { color: "wax", Body: Candle },
  { color: "cloud", Body: Cloud },
  { color: "spider", Body: Spider },
  { color: "blot", Body: BlotSprout, edge: PAPER },
  { color: "blot", Body: BlotBeanie, edge: PAPER },
  { color: "blot", Body: BlotBandana, edge: PAPER },
];
const CUTE_BOSS: Def = { color: "boss", Body: Boss };

// 試看看：整組換成獨眼黑球。切回原本那組就把 BLOT_ONLY 改成 false
const BLOT_ONLY = true;
const BLOTS: Def[] = [BlotSprout, BlotBeanie, BlotBandana, BlotBow].map((Body) => ({ color: "blot", Body, edge: PAPER }));
// 獸人先排在第 5 隻（5 關的遊戲裡第 5 隻是魔王，要 6 關以上才會出現）
BLOTS.push({ color: "orc", Body: Orc, edge: LINE, still: true });
const MONSTERS = BLOT_ONLY ? BLOTS : CUTE;
const BOSS: Def = BLOT_ONLY ? { color: "blot", Body: BlotKing, edge: PAPER } : CUTE_BOSS;
