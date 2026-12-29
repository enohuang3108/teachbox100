"use client";

import { hubs, pages } from "@/app/pages.config";
import { FeedbackButton } from "@/components/atoms/FeedbackButton";
import { AccountMenu } from "@/components/molecules/AccountMenu";
import { FindToolsLink } from "@/components/home/FindToolsLink";
import { STAGE_COLORS } from "@/components/home/stage";
import { OpenShareLinkButton } from "@/components/molecules/OpenShareLinkButton";
import { cn } from "@/lib/utils";
import { Link } from "next-view-transitions";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// 教材頁與分類頁的 logo 已經在 PageTitleBar 裡，不再放一份。
// 學生的搶答頁也不要：那支手機只有一顆按鈕的任務，logo 與意見回饋都是干擾。
const BARE_PATHS = new Set([
  ...Object.values(pages).map((p) => p.path),
  ...Object.values(hubs).map((h) => h.path),
  "/scoreboard/join",
  "/rail-rush/join",
]);

// 回饋是實心主鈕；分享連結是次要入口，用跟首頁「玩玩大富翁」同一套淡框藥丸，不搶回饋的份量
const PILL =
  "bg-ink text-paper cursor-pointer rounded-full font-bold transition-transform duration-150 ease-out active:scale-[0.97]";
const SOFT_PILL =
  "bg-paper text-ink ring-1 ring-ink/15 hover:bg-sand cursor-pointer rounded-full font-bold transition-[background-color,transform] duration-150 ease-out active:scale-[0.97]";

/** 圖形加名字。單元頁的頂列有麵包屑，只放圖形（PageTitleBar） */
const Logo = ({ className, nameClassName }: { className?: string; nameClassName: string }) => (
  <Link
    href="/"
    prefetch={false}
    aria-label="教學箱子，回到首頁"
    className={cn("text-ink flex items-center gap-[0.42em] text-[clamp(20px,1.45vw,26px)] leading-none font-black", className)}
  >
    <Image src="/icons/box.svg" alt="" width={44} height={44} unoptimized priority className="site-logo size-[1.7em]" />
    <span aria-hidden className={nameClassName}>
      教學箱子
    </span>
  </Link>
);

/** 手機頂列放不下全名，看得到的只有「分享連結」「回饋」；報讀軟體照樣唸全名 */
const UseLabel = ({ children }: { children: string }) => (
  <>
    <span className="sr-only">使用{children}</span>
    <span aria-hidden>
      <span className="max-md:hidden">使用</span>
      {children}
    </span>
  </>
);

/** 手機頂列放不下，改從頭像選單進去 */
const MyLink = ({ className }: { className: string }) => (
  <Link href="/my/lessons" prefetch={false} className={`${SOFT_PILL} ${className} max-md:hidden`}>
    我的教材
  </Link>
);

/** 首頁：整列浮在場景上，不佔位。捲到最下面的目錄就收起「找教具」這一顆 */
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

  const pill = "whitespace-nowrap px-2 py-2 text-[13px] min-[420px]:px-2.5 md:px-4 md:py-2.5 md:text-sm";
  return (
    // 到了目錄要有底色，不然 logo 與按鈕會壓到捲過去的標籤和圖
    <header
      data-home="chrome"
      className="home-chrome pointer-events-none fixed inset-x-0 top-0 z-(--z-overlay) flex items-center justify-between pt-[calc(env(safe-area-inset-top)+0.375rem)] pb-1.5 transition-colors duration-200 md:pt-3"
      style={atCatalog ? { backgroundColor: STAGE_COLORS[5] } : undefined}
    >
      <Logo className="pointer-events-auto min-h-11" nameClassName="max-md:hidden" />
      <div className="pointer-events-auto flex items-center gap-1 min-[380px]:gap-1.5 md:gap-2">
        {/* 前三顆的順序每頁都一樣 */}
        <MyLink className={pill} />
        <OpenShareLinkButton className={`${SOFT_PILL} ${pill}`} label={<UseLabel>分享連結</UseLabel>} />
        <FeedbackButton className={`${SOFT_PILL} ${pill}`} label={<UseLabel>回饋</UseLabel>} />
        {/* 比 390 還窄的手機放不下 */}
        <Link href="/sponsor" prefetch={false} className={`${SOFT_PILL} ${pill} max-[389px]:hidden`}>
          支持專案
        </Link>
        {!atCatalog && <FindToolsLink className={`${PILL} ${pill}`} />}
        <AccountMenu className="size-[37px] md:size-10" />
      </div>
    </header>
  );
};

export const AppChrome = () => {
  const pathname = usePathname();
  if (pathname === "/") return <HomeChrome />;
  // /three/…：開發時比對用的 three.js 版（app/three）
  if (pathname && (BARE_PATHS.has(pathname) || pathname.startsWith("/three/"))) return null;

  // 「我的教材」與共享題庫的實心鈕在頁面裡，頂列不跟它搶
  const feedback = pathname?.startsWith("/my/") ? SOFT_PILL : PILL;
  return (
    <>
      {/* 手機：實心 header 佔位。浮動元素會壓到卡片標題，小螢幕沒有空間可以讓 */}
      <header className="border-ink/8 sticky top-0 z-(--z-overlay) border-b pt-[env(safe-area-inset-top)] md:hidden" style={{ backgroundColor: STAGE_COLORS[0] }}>
        <div className="flex items-center justify-between px-3 py-1.5">
          <Logo nameClassName="max-[359px]:hidden" />
          <div className="flex items-center gap-2">
            <OpenShareLinkButton className={`${SOFT_PILL} px-3.5 py-2 text-[13px]`} label={<UseLabel>分享連結</UseLabel>} />
            <FeedbackButton className={`${feedback} px-3.5 py-2 text-[13px]`} label={<UseLabel>回饋</UseLabel>} />
            <AccountMenu className="size-[37px]" />
          </div>
        </div>
      </header>

      {/* 桌機：版面夠寬，維持浮在四角 */}
      <div className="fixed top-5 left-5 z-(--z-header) hidden md:block">
        <Logo nameClassName="" />
      </div>
      <div className="fixed top-4 right-4 z-(--z-overlay) hidden items-center gap-2 md:flex">
        <MyLink className="px-4 py-2.5 text-sm" />
        <OpenShareLinkButton className={`${SOFT_PILL} px-4 py-2.5 text-sm`} label="使用分享連結" />
        <FeedbackButton className={`${feedback} px-4 py-2.5 text-sm`} />
        <AccountMenu className="size-10" />
      </div>
    </>
  );
};
