"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { IconTips } from "@/components/atoms/IconButton";
import { MyTabs } from "@/components/my/MyTabs";
import { Account } from "@/components/my/Account";
import { cn } from "@/lib/utils";
import Image from "next/image";
import { useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";

/** 資料在瀏覽器裡，server 畫的時候還不知道有幾份 */
const useHydrated = () => useSyncExternalStore(() => () => {}, () => true, () => false);

/** 主要動作實心、次要的淡框，跟首頁的藥丸同一套 */
export const Pill = ({ soft, className, ...props }: ComponentProps<typeof Button> & { soft?: boolean }) => (
  <Button
    {...props}
    className={cn(
      "duration-hover h-12 flex-1 rounded-full px-5 sm:max-w-48 lg:max-w-none text-base font-extrabold transition-[background-color,transform] ease-out active:scale-[0.97] lg:flex-none",
      soft ? "bg-paper text-ink ring-ink/15 hover:bg-sand ring-1" : "bg-ink text-paper hover:bg-ink/85",
      className,
    )}
  />
);

/** 刪了馬上不見，幾秒內可以復原：比每次先問一句快，也不怕手滑 */
export const toastRemoved = (title: string, undo: () => void) =>
  toast(`已刪除「${title}」`, { duration: 8_000, action: { label: "復原", onClick: undo } });

/** 「我的教材」每一頁的骨架：左欄標題、切換與動作（捲動時留在原地），右欄清單；手機由上往下排 */
export function MyShell({ actions, foot, children }: {
  actions: ReactNode;
  /** 左欄最下面的補充，手機排在清單後面 */
  foot?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[21rem_minmax(0,1fr)]">
      {/* 手機把這一層攤平，補充才排得到清單後面 */}
      <div className="contents lg:sticky lg:top-28 lg:block lg:self-start">
        <div>
          <h1 className="text-hero">我的教材</h1>
          <div className="mt-5">
            <MyTabs />
          </div>
          <div className="mt-5">{actions}</div>
        </div>
        {foot && <div className="text-muted-foreground order-last text-sm leading-[1.75] lg:mt-8">{foot}</div>}
      </div>
      <div className="min-w-0">
        <IconTips>{children}</IconTips>
      </div>
    </div>
  );
}

/** 清單空的：一張圖、一句現在的狀況。怎麼開始由旁邊的按鈕說，不另外寫 */
export const Empty = ({ image, title, action }: { image: string; title: string; action?: ReactNode }) => (
  <div className="flex flex-col items-center px-4 py-6 text-center lg:min-h-[60svh] lg:justify-center">
    <Image src={image} alt="" width={320} height={240} priority className="h-auto w-56 md:w-72" />
    <p className="text-h2 mt-4">{title}</p>
    {action && <div className="mt-6">{action}</div>}
  </div>
);

/** 自己的清單：課程、題庫、名單共用 */
export function MyPage({ actions, more, what, count, max, unit, empty, children }: {
  actions: ReactNode;
  more?: ReactNode;
  /** 課程、題庫、名單 */
  what: string;
  count: number;
  max: number;
  /** 份、班 */
  unit: string;
  empty: ComponentProps<typeof Empty>;
  children: ReactNode;
}) {
  const hydrated = useHydrated();
  return (
    <MyShell
      actions={<div className="flex gap-2 lg:flex-col">{actions}</div>}
      foot={<Account what={what} count={`${hydrated ? count : 0}／${max} ${unit}`}>{more}</Account>}
    >
      {!hydrated ? <div className="min-h-64" aria-busy /> : count === 0 ? <Empty {...empty} /> : children}
    </MyShell>
  );
}
