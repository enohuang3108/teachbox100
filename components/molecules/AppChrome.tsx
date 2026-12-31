"use client";

import { hubs, pages } from "@/app/pages.config";
import { FeedbackButton } from "@/components/atoms/FeedbackButton";
import { AccountMenu } from "@/components/molecules/AccountMenu";
import { FindToolsLink } from "@/components/home/FindToolsLink";
import { noteReturning } from "@/components/home/RenamedNotice";
import { STAGE_COLORS } from "@/components/home/stage";
import { OpenShareLinkButton } from "@/components/molecules/OpenShareLinkButton";
import { cn } from "@/lib/utils";
import { Link } from "next-view-transitions";
import dynamic from "next/dynamic";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";

// 教材頁與分類頁的 logo 已經在 PageTitleBar 裡，不再放一份。
// 學生的搶答頁也不要：那支手機只有一顆按鈕的任務，logo 與意見回饋都是干擾。
const BARE_PATHS = new Set([
  ...Object.values(pages).map((p) => p.path),
  ...Object.values(hubs).map((h) => h.path),
  "/scoreboard/join",
  "/rail-rush/join",
]);

// 找教具是唯一的實心鈕，其他都是淡框藥丸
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

/** 首頁捲到最下面的目錄了沒 */
function useAtCatalog(home: boolean) {
  const [atCatalog, setAtCatalog] = useState(false);
  useEffect(() => {
    const catalog = home && document.getElementById("games");
    if (!catalog) return;
    // 目錄頂端碰到這一列就算到了
    const observer = new IntersectionObserver(
      ([entry]) =>
        setAtCatalog(entry.isIntersecting || entry.boundingClientRect.top < 0),
      { rootMargin: "0px 0px -90% 0px" },
    );
    observer.observe(catalog);
    return () => {
      observer.disconnect();
      setAtCatalog(false);
    };
  }, [home]);
  return atCatalog;
}

const BUTTON = "whitespace-nowrap px-2 py-2 text-[13px] min-[420px]:px-2.5 md:px-4 md:py-2.5 md:text-sm";

/** 按了才載入，其他頁不用多背這一包 */
const FindToolsDialog = dynamic(() => import("@/components/organisms/FindToolsDialog").then((m) => m.FindToolsDialog), { ssr: false });

/** 「我的教材」裡用視窗找，不離開手上的清單 */
function FindToolsButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${PILL} ${BUTTON} max-md:hidden`}>
        找教具
      </button>
      {open && <FindToolsDialog onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * 單元以外每一頁的頂列，桌機的位置與按鈕完全一樣，換頁時才不會跳。
 * 首頁浮在場景上，捲到目錄就收起「找教具」；手機的首頁把名字放在標題上面，其他頁把後兩顆收掉。
 */
export const AppChrome = () => {
  const pathname = usePathname();
  const home = pathname === "/";
  const atCatalog = useAtCatalog(home);
  useEffect(noteReturning, []);
  // /three/…：開發時比對用的 three.js 版（app/three）
  if (pathname && (BARE_PATHS.has(pathname) || pathname.startsWith("/three/"))) return null;

  // 底下有場景的不墊底色；其他頁要墊，不然捲過去的字會跟按鈕疊在一起
  const solid = home ? atCatalog : !pathname?.startsWith("/sponsor");
  return (
    <header
      data-home={home ? "chrome" : undefined}
      className={cn(
        "site-chrome pointer-events-none top-0 z-(--z-overlay) flex items-center justify-between pt-[calc(env(safe-area-inset-top)+0.375rem)] pb-1.5 transition-colors duration-200 md:fixed md:inset-x-0 md:pt-3",
        home ? "fixed inset-x-0" : "max-md:border-ink/8 max-md:sticky max-md:border-b max-md:bg-(--chrome)",
        solid && "bg-(--chrome)",
      )}
      style={{ "--chrome": STAGE_COLORS[0] } as CSSProperties}
    >
      <Logo className="pointer-events-auto min-h-11" nameClassName={home ? "max-md:hidden" : "max-[359px]:hidden"} />
      <div className="pointer-events-auto flex items-center gap-1 min-[380px]:gap-1.5 md:gap-2">
        <MyLink className={BUTTON} />
        <OpenShareLinkButton className={`${SOFT_PILL} ${BUTTON}`} label={<UseLabel>分享連結</UseLabel>} />
        <FeedbackButton className={`${SOFT_PILL} ${BUTTON}`} label={<UseLabel>回饋</UseLabel>} />
        {/* 比 390 還窄的手機放不下 */}
        <Link href="/sponsor" prefetch={false} className={cn(SOFT_PILL, BUTTON, home ? "max-[389px]:hidden" : "max-md:hidden")}>
          支持專案
        </Link>
        {home ? (
          !atCatalog && <FindToolsLink className={`${PILL} ${BUTTON}`} />
        ) : pathname?.startsWith("/my/") ? (
          <FindToolsButton />
        ) : (
          <Link href="/#games" prefetch={false} className={`${PILL} ${BUTTON} max-md:hidden`}>
            找教具
          </Link>
        )}
        <AccountMenu className="size-[37px] md:size-10" />
      </div>
    </header>
  );
};
