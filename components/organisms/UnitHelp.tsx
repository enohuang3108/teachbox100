"use client";

import type { Page } from "@/app/pages.config";
import { UnitSeoSection } from "@/components/organisms/UnitSeoSection";
import { CircleHelp, X } from "lucide-react";
import { useRef } from "react";

const ICON_BTN =
  "hover:bg-ink/[0.06] grid size-9 shrink-0 cursor-pointer place-items-center rounded-full transition-[background-color,transform] duration-press ease-out active:scale-[0.97]";

/**
 * 開始後與分類頁的「?」：說明、課綱、FAQ 與相關教具。開始前在設定卡的「說明」分頁。
 * 用原生 dialog：關著時文字仍在 server 回傳的 HTML 裡，搜尋引擎讀得到。
 */
export function UnitHelp({
  pageKey,
  page,
  className = ICON_BTN,
  onOpenChange,
}: {
  pageKey: string;
  page: Page;
  className?: string;
  onOpenChange?: (open: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" aria-label="說明" className={className}
        onClick={() => {
          dialog.current?.showModal();
          onOpenChange?.(true);
        }}
      >
        <CircleHelp size={20} aria-hidden />
      </button>
      <dialog
        ref={dialog}
        onClose={() => onOpenChange?.(false)}
        aria-label={`${page.title}說明`}
        // 內容墊滿整個 dialog，點到 dialog 本身就是點在外面的遮罩
        onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
        className="bg-card text-foreground backdrop:bg-ink/40 m-auto max-h-[min(44rem,88dvh)] w-[min(44rem,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain rounded-2xl"
      >
        <div className="relative p-6 md:p-8">
          <button type="button" aria-label="關閉說明" className={`${ICON_BTN} bg-card absolute top-3 right-3 z-10`} onClick={() => dialog.current?.close()}>
            <X size={20} aria-hidden />
          </button>
          <UnitSeoSection pageKey={pageKey} page={page} className="mt-0 border-t-0 pt-0" />
        </div>
      </dialog>
    </>
  );
}
