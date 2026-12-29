"use client";

import "./plaza.css";
import { useTheme } from "@/components/home/theme";
import { LAYOUT } from "@/components/sponsor/generated/layout";
import { Stroller } from "@/components/sponsor/Stroller";
import type { Walker } from "@/lib/sponsor";
import Image from "next/image";
import type { CSSProperties } from "react";

const { check, ground, pond, prop } = LAYOUT;
type Prop = (typeof prop.kinds)[number];

/** 至少 12 格：桌機 4 欄、平板 3 欄、手機 2 欄都剛好排滿。前 12 個人照這個順序放，人少時才不會全擠在第一排；之後的一格一格往下接 */
const BLOCK = 12;
const SLOTS = [1, 6, 3, 8, 4, 10, 0, 5, 11, 2, 9, 7];
/** 每一格旁邊的擺設，沒寫的就留白 */
const DECOR: Partial<Record<number, Prop>> = { 0: "table", 2: "bench", 3: "tree", 5: "sheep", 6: "rock", 8: "bush", 9: "table", 11: "graze" };

/** 每一格的時間差與前後位置，照格子算，重新整理也一樣 */
const spread = (i: number) => ({ "--late": ((i * 7) % 12) / 12, "--deep": ((i * 5) % 7) / 7 }) as CSSProperties;

/** 高的擺設跟人排前後：走在後面的人會被擋住，不會像站在傘上。矮的一律在人後面，才不會蓋到名字 */
const TALL = new Set<Prop>(["table", "tree", "bush", "pine"]);
/** 每 12 格往後錯開，才不會一直重複同一個排法 */
const decorAt = (i: number) => DECOR[(i + Math.floor(i / BLOCK) * 5) % BLOCK];

/** 作者一直坐在第一張長椅上寫程式，換掉空的那張 */
const AUTHOR_AT = Array.from({ length: BLOCK }, (_, i) => decorAt(i)).indexOf("bench");

const propAt = (at: CSSProperties = {}) => ({ ...at, "--w": prop.w, "--ratio": prop.ratio, "--foot-x": prop.x, "--foot-y": prop.y }) as CSSProperties;

function Decor({ kind, theme, ...at }: { kind: Prop; theme: string } & CSSProperties) {
  return (
    <span aria-hidden className="plaza-prop" style={propAt(at)}>
      <Image src={`/images/sponsor/props-${theme}.webp`} alt="" width={2400} height={300} style={{ transform: `translateX(${(-100 * prop.kinds.indexOf(kind)) / prop.kinds.length}%)` }} />
    </span>
  );
}

/** 岩壁下的草地：請過咖啡的人在這裡散步，各走各的那一格，名字才不會疊在一起。作者一直坐在長椅上寫程式 */
export function Plaza({ walkers, total }: { walkers: Walker[]; total: number }) {
  const theme = useTheme();
  const cells: (Walker | undefined)[] = Array.from({ length: Math.max(BLOCK, walkers.length) });
  walkers.forEach((who, i) => {
    cells[SLOTS[i] ?? i] = who;
  });
  const colors = theme && ground[theme];

  return (
    <section
      id="plaza"
      className="plaza"
      aria-label="請過咖啡的人"
      data-theme={theme ?? undefined}
      style={colors ? ({ "--turf": colors.turf, "--turf-check": colors.check, "--turf-edge": colors.edge } as CSSProperties) : undefined}
    >
      <div aria-hidden className="plaza-ground">
        {/* 草地的格子跟島上同一個角度：地面的兩個方向各自投影 */}
        <svg className="size-full">
          <pattern id="turf" width="2" height="2" patternUnits="userSpaceOnUse" patternTransform={`scale(86) matrix(${check.x} 0 ${check.zx} ${check.zy} 0 0)`}>
            <path d="M0 0h1v1H0zM1 1h1v1H1z" fill="var(--turf-check)" />
          </pattern>
          <rect width="100%" height="100%" fill="url(#turf)" />
        </svg>
      </div>
      {theme && (
        <div aria-hidden className="plaza-pond" style={{ "--w": pond.w, "--ratio": pond.ratio, "--foot-x": pond.x, "--foot-y": pond.y } as CSSProperties}>
          <Image src={`/images/sponsor/pond-${theme}.webp`} alt="" width={640} height={317} />
        </div>
      )}
      <p className="sr-only">作者坐在長椅上寫程式</p>
      <div className="plaza-field">
        <ul aria-hidden className="plaza-decor">
          {cells.map((who, i) => {
            const decor = decorAt(i);
            return (
              <li key={i} data-empty={(!who && i !== AUTHOR_AT) || undefined} style={spread(i)}>
                {theme && i === AUTHOR_AT ? (
                  <span className="plaza-prop plaza-author" style={propAt({ backgroundImage: `url("/images/sponsor/author-${theme}.webp")` })} />
                ) : (
                  theme && decor && !TALL.has(decor) && <Decor kind={decor} theme={theme} />
                )}
              </li>
            );
          })}
        </ul>
        <ul className="plaza-crowd">
          {cells.map((who, i) => {
            const decor = decorAt(i);
            return (
            <li key={i} data-empty={(!who && i !== AUTHOR_AT) || undefined} aria-hidden={!who || undefined} data-mine={who?.mine} style={spread(i)}>
              {theme && decor && TALL.has(decor) && <Decor kind={decor} theme={theme} />}
              {theme && who && (
                // 一格往右、一格往左，隔壁與上下排都錯開
                <Stroller who={who} theme={theme} first={(i + Math.floor(i / 4)) % 2 ? -1 : 1} tag={who.mine ? "你" : undefined} />
              )}
            </li>
            );
          })}
        </ul>
      </div>
      {total > walkers.length && <p className="plaza-more">還有 {total - walkers.length} 位更早請過咖啡的朋友，謝謝你們。</p>}
    </section>
  );
}
