"use client";

import { ConfirmDialog } from "@/components/atoms/ConfirmDialog";
import { IconTips } from "@/components/atoms/IconButton";
import { MyTabs } from "@/components/my/MyTabs";
import { Account } from "@/components/my/Account";
import Image from "next/image";
import { useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";

/** 資料在瀏覽器裡，server 畫的時候還不知道有幾份 */
const useHydrated = () => useSyncExternalStore(() => () => {}, () => true, () => false);

/** 刪除前先問，照救不回來的說。刪了之後的「復原」是手滑的最後機會，不在這裡提 */
export const RemoveDialog = ({ title, description = "刪除後將無法復原。", onCancel, onConfirm }: { title: string; description?: string; onCancel: () => void; onConfirm: () => void }) => (
  <ConfirmDialog open title={`要刪除「${title}」嗎？`} description={description} cancel="取消" confirm="刪除" danger onCancel={onCancel} onConfirm={onConfirm} />
);

/** 刪了之後幾秒內可以復原 */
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
  /** 堂、份 */
  unit: string;
  empty: ComponentProps<typeof Empty>;
  children: ReactNode;
}) {
  const hydrated = useHydrated();
  return (
    <MyShell
      actions={<div className="flex gap-2 lg:flex-col">{actions}</div>}
      foot={<Account what={what} count={`${hydrated ? count : 0}／${max} ${unit}`} max={`${max} ${unit}`}>{more}</Account>}
    >
      {!hydrated ? <div className="min-h-64" aria-busy /> : count === 0 ? <Empty {...empty} /> : children}
    </MyShell>
  );
}
