"use client";

import { homeFilters, homeGroups } from "@/app/home.config";
import { pages } from "@/app/pages.config";
import { FeedbackButton } from "@/components/atoms/FeedbackButton";
import { ANY, canPick, matching, pick, type Picks } from "@/lib/home-filter";
import { getUnitIllustrationSrc } from "@/lib/unit-illustration";
import { cn } from "@/lib/utils";
import * as Radio from "@radix-ui/react-radio-group";
import { Link } from "next-view-transitions";
import Image from "next/image";
import { useLayoutEffect, useState, type ReactNode } from "react";

/** 「不限」的值；radio 的值只能是字串 */
const ALL = "all";

// 從單元回到首頁時，標籤停在剛才選的。只記這個分頁，讀寫被瀏覽器擋掉就當沒選
const PICKS_KEY = "home-picks";
function readPicks(): Picks {
  try {
    const saved: Picks = { ...ANY, ...JSON.parse(sessionStorage.getItem(PICKS_KEY) ?? "{}") };
    return matching(saved).size > 0 ? saved : ANY;
  } catch {
    return ANY;
  }
}

/**
 * 一組標籤：一次選一個，再按一次選到的就取消。
 * 「不限」用淡色，只有真的選了才是黑的，一眼看得出現在篩了什麼。
 * 跟別組湊不出東西的（fits 是 false）變淡，但還是能按：按了別組會讓開
 */
function Tags({ title, options, value, fits, onChange }: {
  title: string;
  options: readonly { value: string; label: string }[];
  value: string | null;
  fits: (value: string) => boolean;
  onChange: (value: string | null) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden className="text-muted-foreground text-sm font-bold whitespace-nowrap">{title}</span>
      <Radio.Root
        aria-label={title}
        value={value ?? ALL}
        onValueChange={(next) => onChange(next === ALL ? null : next)}
        className="bg-sand flex rounded-full p-[3px]"
      >
        {[{ value: ALL, label: "不限" }, ...options].map((o) => (
          <Radio.Item
            key={o.value}
            value={o.value}
            onClick={() => o.value === value && onChange(null)}
            className={cn(
              "data-[state=unchecked]:hover:bg-ink/8 h-11 cursor-pointer rounded-full px-2 text-base font-extrabold whitespace-nowrap transition-[background-color,color,transform] duration-hover active:scale-[0.97] md:px-2.5",
              o.value === ALL ? "data-[state=checked]:bg-paper" : "data-[state=checked]:bg-ink data-[state=checked]:text-paper",
              o.value !== ALL && !fits(o.value) && "text-ink/40",
            )}
          >
            {o.label}
          </Radio.Item>
        ))}
      </Radio.Root>
    </div>
  );
}

/**
 * 首頁最下面的「找教具」：24 個單元一次全列（都在 HTML 裡，爬蟲讀得到），上面三組標籤可以一起選。
 * 電腦三欄，每欄 2×4 張圖，圖跟著螢幕高度縮，一屏看完；不符合的變淡、位置不動。
 * 手機一路往下滑，不符合的收起來，才不用滑過一堆淡掉的圖。
 * 「我的教材」用視窗開同一份（FindToolsDialog），heading 是視窗的標題。more 是教具格子下面那行，首頁才有
 */
export function HomeCatalog({ heading, more }: { heading?: ReactNode; more?: ReactNode }) {
  const [picks, setPicks] = useState(ANY);
  // server 不知道選了什麼，第一次 render 一律全部；在畫出來之前換過去，不會閃
  useLayoutEffect(() => setPicks(readPicks()), []);
  const choose = (next: Picks) => {
    setPicks(next);
    try {
      sessionStorage.setItem(PICKS_KEY, JSON.stringify(next));
    } catch {
      /* 存不了就算了 */
    }
  };
  const found = matching(picks);
  const filtered = Object.values(picks).some(Boolean);

  return (
    <>
      <div className={cn("mb-3 flex flex-wrap items-center gap-x-4 gap-y-2.5", heading && "xl:pr-10")}>
        <div className="flex min-h-11 items-center gap-2.5">
          {/* 右上角的「找教具」跳過來時，焦點落在這裡 */}
          {heading ?? <h2 id="find-tools" tabIndex={-1} className="whitespace-nowrap outline-none">找教具</h2>}
          <output className="text-base font-bold whitespace-nowrap">{filtered && `${found.size} 個`}</output>
          {filtered && (
            <button
              type="button"
              onClick={() => choose(ANY)}
              className="ring-ink/15 hover:bg-sand h-11 cursor-pointer rounded-full px-3 text-base font-extrabold whitespace-nowrap ring-1 transition-[background-color,transform] duration-hover active:scale-[0.97]"
            >
              清除
            </button>
          )}
        </div>
        <div className="flex basis-full flex-wrap gap-x-4 gap-y-1.5 xl:ml-auto xl:basis-auto">
          {homeFilters.map(({ key, title, options }) => (
            <Tags
              key={key}
              title={title}
              options={options}
              value={picks[key]}
              fits={(value) => canPick(picks, key, value)}
              onChange={(value) => choose(pick(picks, key, value))}
            />
          ))}
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {homeGroups.map((group) => (
          <section
            key={group.key}
            aria-labelledby={`catalog-${group.key}`}
            className={group.units.some(({ key }) => found.has(key)) ? undefined : "max-md:hidden"}
          >
            <h3 id={`catalog-${group.key}`} className="text-muted-foreground mb-1.5 text-base leading-snug font-bold">
              {group.title}
            </h3>
            <ul className="grid grid-cols-3 gap-2.5 md:grid-cols-2 md:gap-y-2">
              {group.units.map(({ key }) => (
                <li
                  key={key}
                  inert={!found.has(key)}
                  className="transition-opacity duration-200 ease-out inert:opacity-[0.14] motion-reduce:transition-none max-md:inert:hidden"
                >
                  <Link
                    href={pages[key].path}
                    className="group block rounded-xl text-center transition-transform duration-press ease-out active:scale-[0.97]"
                  >
                    <span className={cn("bg-sand block aspect-3/2 w-full overflow-hidden rounded-xl", heading ? "md:max-h-[calc((94svh-360px)/4)] xl:max-h-[calc((94svh-300px)/4)]" : "md:max-h-[calc((100svh-418px)/4)] xl:max-h-[calc((100svh-360px)/4)]")}>
                      <Image
                        src={getUnitIllustrationSrc(pages[key])}
                        alt=""
                        width={208}
                        height={156}
                        className="duration-hover size-full object-contain p-[3px] transition-transform ease-out group-hover:scale-105 motion-reduce:transition-none"
                      />
                    </span>
                    <span className="mt-1 block text-sm leading-snug font-extrabold md:text-base lg:text-lg lg:leading-snug">{pages[key].title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {!heading && (
        <div className="home-more">
          {more}
          <p>
            還缺哪一件教具？
            <FeedbackButton className="home-link" label="寫給我們" />
          </p>
        </div>
      )}
    </>
  );
}
