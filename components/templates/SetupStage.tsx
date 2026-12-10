"use client";

import type { PageWithKey } from "@/app/pages.config";
import { cn } from "@/lib/utils";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { GAME_STAGE_ID } from "./PageTemplate";

export interface SetupStageProps {
  /** 設定卡開著 */
  open: boolean;
  /** 已經按過開始：之後再開設定，遊戲留在後面 */
  started: boolean;
  /** 設定卡的內容（StepSetup 給 tabs） */
  panel: ReactNode;
  /** 遊戲中按 Esc */
  onClose: () => void;
}

/**
 * 設定頁與遊戲是同一個舞台：場景（children）一直都在，設定卡浮在右邊、標題在左下。
 * 場景要自己避開設定卡：右邊讓出 --setup-w。手機只有設定卡。
 */
export function SetupStage({
  page,
  open,
  started,
  panel,
  onClose,
  children,
}: SetupStageProps & { page: PageWithKey; children: ReactNode }) {
  // 退場動畫中留住關閉前的內容，按鈕字才不會在滑出去時變掉
  const shown = useRef(panel);
  if (open) shown.current = panel;

  return (
    <main className={cn(!started && "h-dvh overflow-hidden")}>
      <div
        id={GAME_STAGE_ID}
        data-unit={String(page.key)}
        className="relative w-full max-md:pt-20"
        style={{ "--setup-w": "clamp(22rem, 42vw, 35rem)" } as CSSProperties}
      >
        <div data-stage-inner inert={open}>
          {children}
        </div>

        {/* 底下墊一層紙色漸層：運鏡拉近時標題後面會是城堡、草地，沒墊會看不清楚 */}
        <div
          aria-hidden={started}
          className={cn(
            "from-paper via-paper/85 pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t to-transparent pt-28 pr-[calc(var(--setup-w)+2.5rem)] pb-10 pl-10 transition-[opacity,visibility] duration-(--duration-normal) ease-out max-md:hidden",
            started && "invisible opacity-0",
          )}
        >
          <p className="text-hero text-ink">{page.title}</p>
          <p className="text-body-lg text-ink-soft mt-2 text-balance">{page.slogan}</p>
        </div>

        {/* 遊戲中打開設定：後面的遊戲看得到、稍微暗下來 */}
        <div
          aria-hidden
          className={cn(
            "bg-ink/30 pointer-events-none fixed inset-0 z-(--z-sticky) transition-opacity duration-(--duration-normal) ease-out",
            !(open && started) && "opacity-0",
          )}
        />

        <DialogPrimitive.Root open={open} modal={false} onOpenChange={(next) => !next && started && onClose()}>
          <DialogPrimitive.Content
            aria-describedby={undefined}
            // 一進頁面不搶焦點；遊戲中打開才把焦點移進來
            onOpenAutoFocus={(event) => !started && event.preventDefault()}
            onInteractOutside={(event) => event.preventDefault()}
            className="bg-card border-border data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-right-16 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-right-full motion-reduce:data-[state=open]:slide-in-from-right-0 motion-reduce:data-[state=closed]:slide-out-to-right-0 fixed inset-x-3 top-[calc(env(safe-area-inset-top)+5rem)] bottom-3 z-(--z-overlay) overflow-hidden rounded-2xl border shadow-lg outline-none data-[state=closed]:duration-500 data-[state=open]:duration-300 ease-out md:left-auto md:w-(--setup-w)"
          >
            {shown.current}
          </DialogPrimitive.Content>
        </DialogPrimitive.Root>
      </div>
    </main>
  );
}
