"use client";

import { BackupButton } from "@/components/organisms/BackupButton";
import { useSyncExternalStore, type ReactNode } from "react";

/** 資料在瀏覽器裡，server 畫的時候還不知道有幾份 */
export const useHydrated = () => useSyncExternalStore(() => () => {}, () => true, () => false);

/** 「我的教材」每一頁的骨架：說明與按鈕在上、清單在中間、資料存在哪在最下面 */
export function MyList({ description, actions, empty, count, max, children }: {
  description: string;
  actions: ReactNode;
  /** 一份都沒有時顯示的話 */
  empty: string;
  count: number;
  /** 最多幾份 */
  max: number;
  children: ReactNode;
}) {
  const hydrated = useHydrated();
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body text-muted-foreground">{description}</p>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>
      {!hydrated ? (
        <div className="border-border bg-card h-40 rounded-2xl border" aria-hidden />
      ) : count === 0 ? (
        <p className="border-border bg-card text-body text-muted-foreground rounded-2xl border border-dashed px-6 py-12 text-center">{empty}</p>
      ) : (
        children
      )}
      <div className="text-caption text-muted-foreground flex flex-wrap items-center justify-between gap-2">
        <span>
          <span className="tabular-nums">{hydrated ? count : 0}／{max} 份</span>　資料只存在這台裝置的瀏覽器裡。
        </span>
        <BackupButton />
      </div>
    </section>
  );
}
