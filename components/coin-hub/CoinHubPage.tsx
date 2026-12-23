"use client";

import { hubs, pages } from "@/app/pages.config";
import { HoverPrefetchLink } from "@/components/atoms/HoverPrefetchLink";
import { useSpots, type Engine, type WorldHandle } from "@/components/practice/Spots";
import { HubTemplate } from "@/components/templates/HubTemplate";
import { useInsets } from "@/lib/hooks/useInsets";
import { pageSeo } from "@/lib/seo-content";
import { getUnitIllustrationSrc } from "@/lib/unit-illustration";
import { cn } from "@/lib/utils";
import Image from "next/image";
import { useRef, useState } from "react";

const HUB_KEY = "coin";
const STEPS = pageSeo[HUB_KEY].steps!;
/** 場景沒有要換的狀態，給同一個空的就好 */
const STATE = {};

/**
 * 認識金錢分類頁：小火車串起六站，一站一個單元，照學習順序 1 到 6。
 * 橫的大螢幕整頁是 3D，每一站就是連結（park:）；手機與直的螢幕上面一條 3D，下面排成卡片（list:，畫不出 3D 也是）。
 * 兩種版面同一份清單，只差樣式（styles/globals.css 的 park、list）。
 */
export function CoinHubPage({ Engine }: { Engine: Engine }) {
  const [frame, insets] = useInsets();
  const [flat, setFlat] = useState(false);
  const world = useRef<WorldHandle>(null);
  const { update, follow } = useSpots();

  return (
    <HubTemplate hubKey={HUB_KEY}>
      <main data-coin-hub data-flat={flat || undefined} className="park:h-svh park:overflow-hidden relative isolate">
        {!flat && (
          <div className="list:h-[min(62vw+4.5rem,75svh)] relative w-full park:absolute park:inset-0">
            <Engine state={STATE} shot="setup" insets={insets} handle={world} onSpots={update} onFail={() => setFlat(true)} />
            <div ref={frame} className="pointer-events-none absolute inset-x-0 top-18 bottom-0 park:top-20 park:bottom-6" />
          </div>
        )}
        {/* 底下墊一層紙色漸層：標題後面是溪與草地，午夜配色更暗，沒墊會看不清楚（同 SetupStage） */}
        <div
          className={cn(
            "list:mx-auto list:max-w-4xl list:px-5 list:pt-6 park:from-paper park:via-paper/80 park:pointer-events-none park:absolute park:top-0 park:left-0 park:bg-radial-[at_0%_0%] park:to-transparent park:to-70% park:pt-24 park:pr-28 park:pb-20 park:pl-10",
            flat && "pt-24",
          )}
        >
          <h1 className="text-hero text-ink">{hubs[HUB_KEY].title}</h1>
          <p className="text-body-lg text-ink-soft mt-1">照火車的順序玩，
            {/* 窄一點的橫螢幕分兩行，才不會壓到第 1 站 */}
            <br className="hidden park:max-xl:inline" />從第 1 站開始
          </p>
        </div>
        <nav aria-label="建議的學習順序" className="list:mx-auto list:max-w-4xl list:px-5 list:pt-5 list:pb-12">
          <ol className="list:grid list:gap-3 list:sm:grid-cols-2">
            {STEPS.map(({ pageKey, note }, i) => {
              const page = pages[pageKey];
              const hop = () => world.current?.call("hop", i);
              return (
                // 引擎算好位置（寫了 transform）才出現，不會先在左上角疊成一堆
                <li
                  key={pageKey}
                  ref={follow(`stop${i + 1}`)}
                  className="list:visible! list:h-auto! list:w-auto! list:transform-none! park:absolute park:top-0 park:left-0 park:not-[[style*=transform]]:opacity-0"
                >
                  <HoverPrefetchLink
                    href={page.path}
                    onPointerEnter={hop}
                    onFocus={hop}
                    className="group list:bg-card list:border-border list:flex list:h-full list:items-center list:gap-3 list:rounded-2xl list:border list:p-3 focus-visible:ring-ring rounded-3xl outline-none focus-visible:ring-4 park:absolute park:inset-0"
                  >
                    <Image
                      src={getUnitIllustrationSrc(page)}
                      alt=""
                      width={160}
                      height={120}
                      sizes="112px"
                      className="park:hidden w-24 shrink-0 object-contain sm:w-28"
                    />
                    <span className="min-w-0">
                      <span className="park:bg-card park:border-ink park:absolute park:bottom-0 park:left-1/2 park:-translate-x-1/2 park:border-2 park:py-1 park:pr-4 park:pl-1.5 park:group-hover:bg-brand-yellow park:group-focus-visible:bg-brand-yellow text-ink duration-hover flex items-center gap-2 rounded-full text-base font-extrabold whitespace-nowrap transition-colors lg:text-lg">
                        <span className="bg-ink text-paper grid size-7 shrink-0 place-items-center rounded-full text-sm font-black lg:size-8 lg:text-base">{i + 1}</span>
                        {page.title}
                      </span>
                      <span className="park:hidden text-muted-foreground mt-1.5 block text-sm leading-[1.7]">{note}</span>
                    </span>
                  </HoverPrefetchLink>
                </li>
              );
            })}
          </ol>
        </nav>
      </main>
    </HubTemplate>
  );
}
