"use client";

import type { PageWithKey } from "@/app/pages.config";
import { PlayBar, type PlayControls } from "@/components/molecules/PlayBar";
import { SetupHelpContext } from "@/components/organisms/SetupHelp";
import { UnitSeoSection } from "@/components/organisms/UnitSeoSection";
import { LessonAsk } from "@/components/organisms/LessonAsk";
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
  /** 給了就在開始之後把頂列換成遊玩頁的圓鈕（PlayBar） */
  play?: PlayControls;
  /** 開始後是一般的頁面（頂列、內容置中），不是鋪滿的舞台。計時器用：使用畫面固定，只有設定頁換成設定卡 */
  plain?: boolean;
}

/**
 * 設定頁與遊戲是同一個舞台：場景（children）一直都在，設定卡浮在右邊、標題在左下。
 * 場景要自己避開設定卡：右邊讓出 --setup-w。手機只有設定卡。
 * plain 的 class 要跟 PageTemplate 沒有 setup 時的版面一樣。
 */
export function SetupStage({
  page,
  open,
  started,
  panel,
  onClose,
  play,
  plain = false,
  children,
}: SetupStageProps & { page: PageWithKey; children: ReactNode }) {
  // 退場動畫中留住關閉前的內容，按鈕字才不會在滑出去時變掉
  const shown = useRef(panel);
  if (open) shown.current = panel;
  /** 開始前的設定卡多一個「說明」分頁；開始後改由遊玩頁的「?」給。退場時照關閉前的樣子 */
  const help = useRef(!started);
  if (open) help.current = !started;
  const asPage = plain && started;

  return (
    <main
      className={cn(!started && "h-dvh overflow-hidden", asPage && "flex min-h-[calc(100svh-4rem)] flex-col items-center p-4 md:p-8")}
      style={asPage ? { justifyContent: "safe center" } : undefined}
    >
      <div
        id={GAME_STAGE_ID}
        data-unit={String(page.key)}
        // 圓鈕直接浮在場景上，場景鋪滿；有頂列的才讓位
        // 開始前先給高度：有些場景等程式到了才出現，沒有高度的話左下角的標題會先跑到畫面外
        className={asPage ? "mx-auto w-full max-w-4xl" : cn("relative w-full", !started && "md:min-h-svh", !(started && play) && "max-md:pt-20")}
        style={{ "--setup-w": "clamp(22rem, 42vw, 35rem)" } as CSSProperties}
      >
        <div data-stage-inner inert={open || play?.pause?.paused}>
          {asPage ? <div className="w-full">{children}</div> : children}
        </div>
        {started && play && <PlayBar page={page} setupOpen={open} play={play} />}
        <LessonAsk onBlock={play?.pause?.setBlocked} />

        {/* 底下墊一層紙色漸層：運鏡拉近時標題後面會是城堡、草地，沒墊會看不清楚 */}
        <div
          aria-hidden={started}
          data-testid="setup-title"
          className={cn(
            "from-paper via-paper/85 pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t to-transparent pt-28 pr-[calc(var(--setup-w)+2.5rem)] pb-10 pl-10 transition-[opacity,visibility] duration-(--duration-normal) ease-out max-md:hidden",
            started && "invisible opacity-0",
            // 背後是紙不是場景，不用墊
            plain && "bg-none",
            asPage && "hidden",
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

        {/* 設定卡等瀏覽器端準備好才出現，在那之前說明先放在伺服器的 HTML 裡；卡片開了就換成卡片裡那一份 */}
        {!open && !started && (
          <div hidden>
            <UnitSeoSection pageKey={String(page.key)} page={page} illustration={false} />
          </div>
        )}

        <DialogPrimitive.Root open={open} modal={false} onOpenChange={(next) => !next && started && onClose()}>
          <DialogPrimitive.Content
            aria-describedby={undefined}
            // 一進頁面不搶焦點；遊戲中打開才把焦點移進來
            onOpenAutoFocus={(event) => !started && event.preventDefault()}
            onInteractOutside={(event) => event.preventDefault()}
            className={cn(
              "bg-card border-border data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-right-16 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-right-full motion-reduce:data-[state=open]:slide-in-from-right-0 motion-reduce:data-[state=closed]:slide-out-to-right-0 fixed inset-x-3 bottom-3 z-(--z-overlay) overflow-hidden rounded-2xl border shadow-lg outline-none data-[state=closed]:duration-500 data-[state=open]:duration-300 ease-out md:left-auto md:w-(--setup-w)",
              // 遊玩頁沒有頂列要讓，設定卡從上到下，連右邊那排鈕一起蓋住
              started && play ? "top-[calc(env(safe-area-inset-top)+0.75rem)]" : "top-[calc(env(safe-area-inset-top)+5rem)]",
            )}
          >
            <SetupHelpContext value={help.current ? page : null}>{shown.current}</SetupHelpContext>
          </DialogPrimitive.Content>
        </DialogPrimitive.Root>
      </div>
    </main>
  );
}
