"use client";

import { hubs, pages } from "@/app/pages.config";
import { Wipe } from "@/components/atoms/Wipe";
import { DRAW_SKY, ISLAND_SIZES, islandStill } from "@/components/home/stage";
import { cn } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { DrawStage } from "./DrawStage";
import type { DrawVersion, ToolKey } from "./types";

const FRAME = "inset-x-0 top-52 bottom-8 md:top-20";
const TAG =
  "bg-card border-ink text-ink border-2 hover:bg-brand-yellow focus-visible:ring-ring rounded-full px-3 py-1.5 text-sm md:px-5 md:py-2.5 md:text-lg font-extrabold whitespace-nowrap transition-colors duration-hover outline-none focus-visible:ring-4";

/** 畫面由左到右、由後到前；位置是 3D 還沒好之前、或畫不出 3D 時用的 */
const TOOLS: [ToolKey, string][] = [
  ["ladder", "left-[18%] top-[62%]"],
  ["gacha", "left-1/2 top-[62%]"],
  ["wheel", "left-[82%] top-[62%]"],
  ["ichiban", "left-[32%] top-[76%]"],
  ["dice", "left-[68%] top-[76%]"],
];

/** 抽籤分類頁：一座島放五種工具，點哪一個鏡頭就飛過去、進它的設定 */
export function DrawHub({ Scene, before, linkOf = (path) => path }: DrawVersion) {
  const router = useRouter();
  // 從旗下工具退回來時第一次畫就要有場景：畫布是同一張，鏡頭接著飛，不能閃一下筆刷
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [flat, setFlat] = useState(false);
  const [tags, setTags] = useState<Partial<Record<ToolKey, HTMLElement>>>({});
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const found = [...nav.current!.querySelectorAll<HTMLElement>("[data-tool]")];
    setTags(Object.fromEntries(found.map((el) => [el.dataset.tool, el])));
  }, []);
  const enter = (key: ToolKey | null) => key && router.push(linkOf(pages[key].path));

  return (
    <main className="relative h-dvh overflow-hidden">
      {/* 畫不出 3D 就放首頁那座島的圖 */}
      {flat && (
        <div data-drawn="" aria-hidden className="pointer-events-none absolute inset-0" style={{ background: DRAW_SKY }}>
          <div className={`absolute grid place-items-center [container-type:size] ${FRAME}`}>
            <Image
              src={islandStill("draw")}
              alt=""
              width={1000}
              height={1000}
              sizes={ISLAND_SIZES}
              loading="eager"
              className="size-[min(100cqw,100cqh)] max-w-none"
            />
          </div>
        </div>
      )}
      {!hydrated ? before : (
        <DrawStage Scene={Scene} view="island" frame={FRAME} tags={tags} onTap={enter} onFail={() => setFlat(true)} />
      )}
      {/* 自己的引擎 0.5 秒內就有 3D，不蓋筆刷 */}
      {!before && <Wipe island="draw" />}
      {/* 名牌就是入口：3D 還沒好之前先排在中間，好了跟著模型走 */}
      <nav ref={nav} aria-label="選一種" className="pointer-events-none absolute inset-0">
        {TOOLS.map(([key, at]) => (
          <span
            key={key}
            data-tool={key}
            // 沒有筆刷蓋著：引擎擺好位置（寫了 transform）才出現，不會先在錯的地方再跳過去
            className={cn("pointer-events-auto absolute -translate-x-1/2", at, before && !flat && "not-[[style*=transform]]:opacity-0")}
          >
            <Link href={linkOf(pages[key].path)} className={`${TAG} block`}>
              {pages[key].title}
            </Link>
          </span>
        ))}
      </nav>
      <div className="pointer-events-none absolute inset-x-0 top-28 text-center md:right-auto md:left-14 md:text-left">
        <h1 className="text-hero text-ink">{hubs.draw.title}</h1>
        <p className="text-body-lg text-ink-soft mt-2">點一個開始</p>
      </div>
    </main>
  );
}
