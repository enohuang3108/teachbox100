"use client";

import { hubs, pages } from "@/app/pages.config";
import { FeedbackButton } from "@/components/atoms/FeedbackButton";
import { HomeMenu } from "@/components/home/HomeMenu";
import { ThemeSwitch } from "@/components/home/ThemeSwitch";
import { STAGE_COLORS } from "@/components/home/stage";
import { OpenShareLinkButton } from "@/components/molecules/OpenShareLinkButton";
import { Link } from "next-view-transitions";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import liteUnits from "@/lib/gl/lite-units.json";

// 教材頁與分類頁的 logo 已經在 PageTitleBar 裡，不再放一份。
// 學生的搶答頁也不要：那支手機只有一顆按鈕的任務，logo 與意見回饋都是干擾。
const BARE_PATHS = new Set([
  ...Object.values(pages).map((p) => p.path),
  ...Object.values(hubs).map((h) => h.path),
  "/scoreboard/join",
  // 自己引擎的單元頁（還沒換掉正式網址的不在單元目錄裡，但一樣是單元頁）；three 是開發時比對用的 three.js 版
  ...Object.values(liteUnits).flatMap((u) => ("setup" in u ? [u.path, u.three, ...("also" in u ? u.also : [])] : [])),
]);

// 回饋是實心主鈕；分享連結是次要入口，用跟首頁「玩玩大富翁」同一套淡框藥丸，不搶回饋的份量
const PILL =
  "bg-ink text-paper cursor-pointer rounded-full font-bold transition-transform duration-150 ease-out active:scale-[0.97]";
const SOFT_PILL =
  "bg-paper text-ink ring-1 ring-ink/15 hover:bg-sand cursor-pointer rounded-full font-bold transition-[background-color,transform] duration-150 ease-out active:scale-[0.97]";

const Logo = ({ size }: { size: number }) => (
  <Link href="/" passHref prefetch={false} aria-label="回到首頁">
    <Image
      src="/icons/logo-192.webp"
      alt="TeachBox100"
      width={size}
      height={size}
      className="site-logo cursor-pointer"
      priority
    />
  </Link>
);

/** 首頁：整列浮在場景上，不佔位。「找教具」打開選單蓋在畫面上；捲到最下面的目錄就收起這一顆 */
const HomeChrome = () => {
  const [atCatalog, setAtCatalog] = useState(false);
  useEffect(() => {
    const catalog = document.getElementById("games");
    if (!catalog) return;
    // 目錄頂端碰到這一列就算到了
    const observer = new IntersectionObserver(
      ([entry]) =>
        setAtCatalog(entry.isIntersecting || entry.boundingClientRect.top < 0),
      { rootMargin: "0px 0px -90% 0px" },
    );
    observer.observe(catalog);
    return () => observer.disconnect();
  }, []);

  const pill = "whitespace-nowrap px-2 min-[380px]:px-3 py-2 text-[13px] md:px-4 md:py-2.5 md:text-sm";
  return (
    // 到了目錄要有底色，不然 logo 與按鈕會壓到捲過去的分類鈕和卡片
    <header
      data-home="chrome"
      className="pointer-events-none fixed inset-x-0 top-0 z-(--z-overlay) flex items-center justify-between px-3 pt-[calc(env(safe-area-inset-top)+0.375rem)] pb-1.5 transition-colors duration-200 md:px-4 md:pt-3"
      style={atCatalog ? { backgroundColor: STAGE_COLORS[5] } : undefined}
    >
      <div className="pointer-events-auto [&_img]:size-11 md:[&_img]:size-16">
        <Logo size={64} />
      </div>
      <div className="pointer-events-auto flex items-center gap-1.5 md:gap-2">
        <OpenShareLinkButton className={`${SOFT_PILL} ${pill}`} label="使用分享連結" />
        <FeedbackButton className={`${SOFT_PILL} ${pill}`} />
        {!atCatalog && (
          <>
            <ThemeSwitch className={`${SOFT_PILL} ${pill}`} />
            <HomeMenu className={`${PILL} ${pill}`} />
          </>
        )}
      </div>
    </header>
  );
};

export const AppChrome = () => {
  const pathname = usePathname();
  if (pathname === "/") return <HomeChrome />;
  if (pathname && BARE_PATHS.has(pathname)) return null;

  return (
    <>
      {/* 手機：實心 header 佔位。浮動元素會壓到卡片標題，小螢幕沒有空間可以讓 */}
      <header className="border-ink/8 bg-paper sticky top-0 z-(--z-overlay) border-b pt-[env(safe-area-inset-top)] md:hidden">
        <div className="flex items-center justify-between px-3 py-1.5">
          <Logo size={44} />
          <div className="flex items-center gap-2">
            <OpenShareLinkButton className={`${SOFT_PILL} px-3.5 py-2 text-[13px]`} label="使用分享連結" />
            <FeedbackButton className={`${PILL} px-3.5 py-2 text-[13px]`} />
          </div>
        </div>
      </header>

      {/* 桌機：版面夠寬，維持浮在四角 */}
      <div className="fixed top-3 left-3 z-(--z-header) hidden md:block">
        <Logo size={64} />
      </div>
      <div className="fixed top-4 right-4 z-(--z-overlay) hidden items-center gap-2 md:flex">
        <OpenShareLinkButton className={`${SOFT_PILL} px-4 py-2.5 text-sm`} label="使用分享連結" />
        <FeedbackButton className={`${PILL} px-4 py-2.5 text-sm`} />
      </div>
    </>
  );
};
