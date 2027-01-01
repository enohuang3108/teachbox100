"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { DialogTitle } from "@/components/atoms/shadcn/dialog";
import { cn } from "@/lib/utils";
import type { ShareConfig } from "@/lib/share/units";
import { SaveLessonDialog, useLessonSaved } from "./SaveLessonDialog";
import { ShareDialog } from "./ShareDialog";
import { SetupHelpContext } from "./SetupHelp";
import { UnitSeoSection } from "./UnitSeoSection";
import { Bookmark, BookmarkCheck, Check, CircleHelp, Share2, type LucideIcon } from "lucide-react";
import { useContext, useId, useState } from "react";
import { usePathname } from "next/navigation";
import { Switch } from "@/components/atoms/shadcn/switch";
import { loadZhuyinFont, useZhuyin, useZhuyinPreferences } from "@/lib/zhuyin";

const PRESS =
  "transition-transform duration-press ease-out active:scale-[0.97]";

/** 「說明」分頁的 key，單元自己的步驟不要用 */
const HELP = "help";

export interface SetupStep {
  key: string;
  label: string;
  icon: LucideIcon;
  /** 側欄與底列用的一句話：目前設了什麼 */
  summary: string;
  /** true 時側欄打勾；沒有「完成」概念的站（規則、玩法）不給 */
  done?: boolean;
  /** 這一站的內容，自己帶標題（h3 ＋ DialogDescription） */
  content: React.ReactNode;
}

/**
 * 開始前的設定旅程，放在 DialogContent 裡用（`max-w-4xl gap-0 overflow-hidden p-0`）。
 * 左側步驟側欄隨時可跳、每站底下寫目前設定；右側捲動內容；底部固定列左邊一句總結，
 * 右邊上一步／下一步，最後一站才是開始。blocker 有值時總結換成紅字原因並擋住開始；
 * 空字串只擋不講 —— 老師還沒動手（例如還沒選檔）時，先別對他亮紅字。
 */
export function StepSetup({
  title,
  steps,
  blocker,
  startLabel,
  onStart,
  tabs = false,
  cancel,
  note,
  share,
  offerZhuyin = false,
  zhuyinStepKey,
  zhuyinPosition = "before",
}: {
  title: string;
  steps: SetupStep[];
  blocker?: string | null;
  startLabel: string;
  onStart: () => void;
  /** 設定頁用：步驟排成上方分頁，開始鈕一直都在、沒有上一步下一步，高度跟著外層 */
  tabs?: boolean;
  /** 開始鈕左邊的退路，例如「不改了，繼續」 */
  cancel?: { label: string; onClick: () => void };
  /** 底列的一句話，取代各步驟的總結 */
  note?: string;
  /** 給了就在最後一步的開始鈕左邊放「儲存課程」（存過一樣的是「已儲存」）與「分享課程」；設定還沒填完（有 blocker）都不能按 */
  share?: ShareConfig;
  /** 有題目或選項可以標注音才開；注音只套在 `.zhuyin-text`，沒有題目的單元給了開關也沒效果 */
  offerZhuyin?: boolean;
  /** 指定注音開關所屬步驟（給了就等於開啟注音）；未指定時每站都顯示。 */
  zhuyinStepKey?: string;
  /** 注音開關放在該步驟內容前方或後方。 */
  zhuyinPosition?: "before" | "after";
}) {
  const [stepKey, setStepKey] = useState(steps[0].key);
  const unit = useContext(SetupHelpContext);
  const helpOpen = tabs && unit !== null && stepKey === HELP;
  const [sending, setSending] = useState<"save" | "share" | null>(null);
  const { saved, mark } = useLessonSaved(share);
  const path = usePathname();
  const zhuyin = useZhuyin(path);
  const setZhuyin = useZhuyinPreferences((state) => state.setEnabled);
  const [fontLoading, setFontLoading] = useState(false);
  const [fontError, setFontError] = useState(false);
  const zhuyinId = useId();
  const index = Math.max(
    0,
    steps.findIndex((s) => s.key === stepKey),
  );
  const blocked = blocker != null;
  const current = steps[index];
  const isLast = tabs || index === steps.length - 1;
  const zhuyinControl = (zhuyinStepKey ? current.key === zhuyinStepKey : offerZhuyin) ? (
    <div className={zhuyinPosition === "after" ? "mt-8" : "mb-6"}>
      <label htmlFor={zhuyinId} className="flex cursor-pointer items-center justify-between gap-4">
        <span className="text-ink text-base font-extrabold">顯示注音</span>
        <Switch
          id={zhuyinId}
          aria-label="顯示注音"
          aria-busy={fontLoading}
          checked={zhuyin}
          disabled={fontLoading}
          onCheckedChange={async (enabled) => {
            setFontError(false);
            if (!enabled) { setZhuyin(path, false); return; }
            setFontLoading(true);
            try {
              await loadZhuyinFont();
              setZhuyin(path, true);
            } catch {
              setFontError(true);
            } finally {
              setFontLoading(false);
            }
          }}
        />
      </label>
      {fontError && <p role="alert" className="mt-2 text-caption text-danger-ink">注音字型載入失敗，請確認網路後再試一次。</p>}
    </div>
  ) : null;

  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr]",
        tabs ? "h-full" : "h-[min(680px,90dvh)] md:grid-cols-[232px_minmax(0,1fr)] md:grid-rows-1",
      )}
    >
      <nav
        aria-label="設定步驟"
        className={cn(
          "flex gap-1 border-b border-border p-3",
          !tabs && "bg-muted/60 pr-12 md:flex-col md:border-r md:border-b-0 md:p-4 md:pr-4",
        )}
      >
        <DialogTitle className={tabs ? "sr-only" : "sr-only font-display text-h3 text-ink md:not-sr-only md:mb-4 md:px-2 md:pt-1"}>
          {title}
        </DialogTitle>
        {(tabs && unit ? [...steps, { key: HELP, label: "說明", icon: CircleHelp, summary: "", done: false }] : steps).map((s, i) => {
          const on = s.key === HELP ? helpOpen : !helpOpen && i === index;
          const Icon = s.icon;
          return (
            <button
              key={s.key}
              type="button"
              aria-current={on ? "step" : undefined}
              onClick={() => setStepKey(s.key)}
              className={cn(
                "flex flex-1 items-center justify-center gap-2 rounded-xl px-2 py-2 text-left whitespace-nowrap transition-[background-color,transform] duration-hover ease-out active:scale-[0.97]",
                !tabs && "md:flex-none md:justify-start md:gap-3 md:px-3 md:py-2.5",
                on ? "bg-secondary" : "hover:bg-secondary/50",
              )}
            >
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-lg",
                  // 手機放不下四個圖示加字，只留字
                  tabs && unit && "max-sm:hidden",
                  !tabs && "md:size-8",
                  on
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  {!tabs && <span className="hidden text-muted-foreground md:inline">{i + 1}</span>}
                  {s.label}
                  {s.done && !tabs && (
                    <Check
                      className="hidden size-3.5 text-success md:block"
                      aria-label="已完成"
                    />
                  )}
                </span>
                {!tabs && <span className="hidden truncate text-caption text-muted-foreground md:block">{s.summary}</span>}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[1fr_auto]">
        {/* 一直都在、只是藏起來：文字不用等點了分頁才有，搜尋引擎讀得到 */}
        {tabs && unit && (
          <div hidden={!helpOpen} className="min-h-0 overflow-y-auto px-5 py-6">
            <UnitSeoSection pageKey={String(unit.key)} page={unit} illustration={false} className="mt-0 border-t-0 pt-0" />
          </div>
        )}
        {!helpOpen && <div
          key={current.key}
          className={cn(
            "min-h-0 overflow-y-auto px-5 py-6 animate-in fade-in-0 slide-in-from-bottom-1 duration-200 motion-reduce:slide-in-from-bottom-0",
            !tabs && "md:px-8",
          )}
        >
          {zhuyinPosition === "before" && zhuyinControl}
          {current.content}
          {zhuyinPosition === "after" && zhuyinControl}
        </div>}

        <footer className={cn("flex flex-wrap items-center justify-between gap-3 border-t border-border bg-card px-5 py-3", !tabs && "md:px-8")}>
          <p className="min-w-0 truncate text-caption text-muted-foreground">
            {blocker ? (
              <span className="text-danger-ink">{blocker}</span>
            ) : (
              (note ?? steps.map((s) => s.summary).join("・"))
            )}
          </p>
          <div className="ml-auto flex flex-wrap justify-end gap-2 max-sm:gap-x-1">
            {isLast && share && (
              <>
                <Button variant="ghost" className={cn("rounded-full max-sm:px-2", PRESS)} disabled={blocked || saved} onClick={() => setSending("save")}>
                  {saved ? <BookmarkCheck className="size-4" aria-hidden /> : <Bookmark className="size-4" aria-hidden />}
                  {saved ? "已儲存" : "儲存課程"}
                </Button>
                <Button variant="ghost" className={cn("rounded-full max-sm:px-2", PRESS)} disabled={blocked} onClick={() => setSending("share")}>
                  <Share2 className="size-4" aria-hidden />
                  分享課程
                </Button>
              </>
            )}
            {cancel && (
              <Button variant="ghost" className={cn("rounded-full", PRESS)} onClick={cancel.onClick}>
                {cancel.label}
              </Button>
            )}
            {!tabs && index > 0 && (
              <Button
                variant="ghost"
                className={cn("rounded-full", PRESS)}
                onClick={() => setStepKey(steps[index - 1].key)}
              >
                上一步
              </Button>
            )}
            {isLast ? (
              <Button
                // 手機放不下三顆，開始鈕自己一排時拉滿
                className={cn("rounded-full px-6 font-bold max-sm:grow", PRESS)}
                disabled={blocked || fontLoading}
                onClick={onStart}
              >
                {startLabel}
              </Button>
            ) : (
              <Button
                className={cn("rounded-full px-6 font-bold", PRESS)}
                onClick={() => setStepKey(steps[index + 1].key)}
              >
                下一步
              </Button>
            )}
          </div>
        </footer>
      </div>
      {sending === "save" && share && <SaveLessonDialog config={share} onSaved={mark} onClose={() => setSending(null)} />}
      {sending === "share" && share && <ShareDialog share={share} onClose={() => setSending(null)} />}
    </div>
  );
}
