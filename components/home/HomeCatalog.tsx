"use client";

import { homeFilters, homeGroups } from "@/app/home.config";
import { pages, type PageKey } from "@/app/pages.config";
import { FeedbackButton } from "@/components/atoms/FeedbackButton";
import { getUnitIllustrationSrc } from "@/lib/unit-illustration";
import { cn } from "@/lib/utils";
import * as Radio from "@radix-ui/react-radio-group";
import { Link } from "next-view-transitions";
import Image from "next/image";
import { useLayoutEffect, useState, type ReactNode } from "react";

/** 「全部」的值；radio 的值只能是字串 */
const ALL = "all";
const TOTAL = homeGroups.reduce((sum, { units }) => sum + units.length, 0);

// 從單元回到首頁時，停在剛才選的分類。只記這個分頁，讀寫被瀏覽器擋掉就當沒選
const PICK_KEY = "home-filter";
function readPick() {
  try {
    return sessionStorage.getItem(PICK_KEY) ?? ALL;
  } catch {
    return ALL;
  }
}

function UnitCard({ unit, imageClass }: { unit: PageKey; imageClass: string }) {
  return (
    <li>
      <Link
        href={pages[unit].path}
        className="group block rounded-xl text-center transition-transform duration-press ease-out active:scale-[0.97]"
      >
        <span className={cn("bg-sand block aspect-3/2 w-full overflow-hidden rounded-xl", imageClass)}>
          <Image
            src={getUnitIllustrationSrc(pages[unit])}
            alt=""
            width={208}
            height={156}
            className="duration-hover size-full object-contain p-[3px] transition-transform ease-out group-hover:scale-105 motion-reduce:transition-none"
          />
        </span>
        <span className="mt-1 block text-sm leading-snug font-extrabold md:text-base lg:text-lg lg:leading-snug">{pages[unit].title}</span>
      </Link>
    </li>
  );
}

/**
 * 首頁最下面的「找教具」：24 個單元一次全列（都在 HTML 裡，爬蟲讀得到），上面一排分類一次選一個。
 * 沒選時電腦三欄，每欄 2×4 張圖，圖跟著螢幕高度縮，一屏看完；選了就只留符合的，從左上角排起。
 * 「我的教材」用視窗開同一份（FindToolsDialog），heading 是視窗的標題。more 是教具格子下面那行，首頁才有
 */
export function HomeCatalog({ heading, more }: { heading?: ReactNode; more?: ReactNode }) {
  const [pick, setPick] = useState(ALL);
  // server 不知道選了什麼，第一次 render 一律全部；在畫出來之前換過去，不會閃
  useLayoutEffect(() => setPick(readPick()), []);
  const choose = (next: string) => {
    setPick(next);
    try {
      sessionStorage.setItem(PICK_KEY, next);
    } catch {
      /* 存不了就算了 */
    }
  };
  const filter = homeFilters.find(({ key }) => key === pick);

  return (
    <>
      <div className={cn("mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5", heading && "xl:pr-10")}>
        {/* 右上角的「找教具」跳過來時，焦點落在這裡 */}
        {heading ?? <h2 id="find-tools" tabIndex={-1} className="whitespace-nowrap outline-none">找教具</h2>}
        <Radio.Root aria-label="分類" value={filter?.key ?? ALL} onValueChange={choose} className="flex flex-wrap gap-1.5 md:gap-2">
          {[{ key: ALL, label: "全部", count: TOTAL }, ...homeFilters.map(({ key, label, units }) => ({ key, label, count: units.length }))].map((o) => (
            <Radio.Item
              key={o.key}
              value={o.key}
              aria-label={`${o.label}，${o.count} 個`}
              className="group bg-sand data-[state=unchecked]:hover:bg-stone data-[state=checked]:bg-ink data-[state=checked]:text-paper h-11 cursor-pointer rounded-full px-3 text-base font-extrabold whitespace-nowrap transition-[background-color,color,transform] duration-hover active:scale-[0.97] lg:px-4"
            >
              {o.label}
              <span className="text-muted-foreground group-data-[state=checked]:text-paper/75 ml-1.5 text-sm tabular-nums max-md:hidden">{o.count}</span>
            </Radio.Item>
          ))}
        </Radio.Root>
      </div>

      {filter ? (
        <ul aria-label={filter.label} className="grid grid-cols-2 gap-x-2.5 gap-y-4 pt-2 md:grid-cols-4 md:gap-x-4 lg:grid-cols-5">
          {filter.units.map((unit) => (
            <UnitCard key={unit} unit={unit} imageClass="md:max-h-[calc((100svh-400px)/3)]" />
          ))}
        </ul>
      ) : (
        <div className="grid gap-5 md:grid-cols-3">
          {homeGroups.map((group) => (
            <section key={group.key} aria-labelledby={`catalog-${group.key}`}>
              <h3 id={`catalog-${group.key}`} className="text-muted-foreground mb-1.5 text-base leading-snug font-bold">
                {group.title}
              </h3>
              <ul className="grid grid-cols-3 gap-2.5 md:grid-cols-2 md:gap-y-2">
                {group.units.map((unit) => (
                  <UnitCard
                    key={unit}
                    unit={unit}
                    imageClass={heading ? "md:max-h-[calc((94svh-360px)/4)] xl:max-h-[calc((94svh-300px)/4)]" : "md:max-h-[calc((100svh-418px)/4)] xl:max-h-[calc((100svh-360px)/4)]"}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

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
