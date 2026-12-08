"use client";

import { hubs, pages } from "@/app/pages.config";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DrawStage } from "./DrawStage";
import type { ToolKey } from "./types";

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
export function DrawHub() {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [tags, setTags] = useState<Partial<Record<ToolKey, HTMLElement>>>({});
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const found = [...nav.current!.querySelectorAll<HTMLElement>("[data-tool]")];
    setTags(Object.fromEntries(found.map((el) => [el.dataset.tool, el])));
  }, []);
  const [flat, setFlat] = useState(false);
  const enter = (key: ToolKey | null) => key && router.push(pages[key].path);

  return (
    <main className="relative h-dvh overflow-hidden">
      {hydrated && (
        <DrawStage view="island" frame="inset-x-0 top-52 bottom-8 md:top-20" tags={tags} onTap={enter} onFail={() => setFlat(true)} />
      )}
      {flat && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/images/home/islands/draw.webp" alt="" className="absolute inset-0 m-auto max-h-[60%] max-w-[90%] object-contain" />
      )}
      {/* 名牌就是入口：3D 還沒好之前先排在中間，好了跟著模型走 */}
      <nav ref={nav} aria-label="選一種" className="pointer-events-none absolute inset-0">
        {TOOLS.map(([key, at]) => (
          <span key={key} data-tool={key} className={`pointer-events-auto absolute ${at} -translate-x-1/2`}>
            <Link href={pages[key].path} className={`${TAG} block`}>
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
