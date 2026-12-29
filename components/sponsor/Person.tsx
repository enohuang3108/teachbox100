import { LAYOUT } from "@/components/sponsor/generated/layout";
import type { Walker } from "@/lib/sponsor";
import Image from "next/image";
import type { CSSProperties } from "react";

const { man } = LAYOUT;
/** 腳底、手捧著的地方在格子裡的位置，給 plaza.css 用 */
const FRAME = {
  "--foot-x": man.x,
  "--foot-y": man.y,
  "--hold-x": man.hold.x,
  "--hold-y": man.hold.y,
  "--ratio": man.ratio,
  "--walk-end": `${((man.walk - 1) / (man.frames - 1)) * 100}%`,
  "--lift": `${(man.walk / (man.frames - 1)) * 100}%`,
  "--sip-x": man.sip.x,
  "--sip-y": man.sip.y,
  "--back-x": man.back.x,
  "--back-y": man.back.y,
  "--back-sheet": `${man.walk * 100}% ${man.looks * 100}%`,
  "--sheet": `${man.frames * 100}% ${man.looks * 100}%`,
} as CSSProperties;

/** 一疊 10 杯，再多就往旁邊排；最多畫 5 疊，不然會整片都是杯子 */
const PILE = 10, MAX_CUPS = 50;

/** 捧著咖啡的小人，原點是腳底。有幾杯就畫幾杯；只有一杯的會停下來喝。大小看外面給的 --u（地面 1 單位是多少 px） */
export function Person({ who, theme, tag }: { who: Walker; theme: string; tag?: string }) {
  return (
    <span className="person" data-sip={who.cups === 1 || undefined} style={{ ...FRAME, "--look": `${(who.look / (man.looks - 1)) * 100}%` } as CSSProperties}>
      <span aria-hidden className="person-turn">
        <span className="person-frame">
          <span className="person-stand" />
          <span className="person-walk" />
          <span className="person-back" />
        </span>
        <span className="person-hold">
          <span className="person-stack">
            {Array.from({ length: Math.min(who.cups, MAX_CUPS) }, (_, i) => (
              <Image key={i} src={`/images/sponsor/cup-${theme}.webp`} alt="" width={150} height={194} style={{ "--n": i % PILE, "--pile": Math.floor(i / PILE) } as CSSProperties} />
            ))}
          </span>
        </span>
      </span>
      <span className="person-name">
        {tag && <b>{tag}</b>}
        {who.name}
        {who.cups > 0 && <span className="sr-only">，{who.cups} 杯咖啡</span>}
      </span>
    </span>
  );
}
