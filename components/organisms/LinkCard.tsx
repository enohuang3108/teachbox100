"use client";

import { pages } from "@/app/pages.config";
import { IconButton, IconTips } from "@/components/atoms/IconButton";
import { QrCode } from "@/components/atoms/QrCode";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/atoms/shadcn/dialog";
import { Input } from "@/components/atoms/shadcn/input";
import { Switch } from "@/components/atoms/shadcn/switch";
import { MAX_LESSON_TITLE } from "@/lib/lessons/library";
import { usesBank, type ShareUnit } from "@/lib/share/units";
import { cn } from "@/lib/utils";
import { Check, Copy, Pencil, RefreshCw } from "lucide-react";
import { STAGE_COLORS } from "@/components/home/stage";
import { Pill } from "@/components/my/Pill";
import { SideRow } from "@/components/my/SideRow";
import { useEffect, useRef, useState } from "react";

export type LinkState = { state: "loading" } | { state: "ok"; url: string; /** 沒登入的才有 */ expiresAt?: number } | { state: "failed"; reason: string; retry: boolean; /** 這個時間到了自動再試 */ again?: number };
const dayOf = (ms: number) => new Date(ms).toLocaleDateString("zh-TW", { year: "numeric", month: "long", day: "numeric" });
export const SHARED_OUT = "今天的分享量用完了，請明天再試";
export const tooOften = (seconds: number): LinkState & { state: "failed" } => ({ state: "failed", reason: "分享太頻繁", retry: true, again: Date.now() + seconds * 1000 });
type Rename = { problem: (title: string) => string | null; rename: (title: string) => string | null };

/** 倒數到能再試，數完自動試一次 */
function Countdown({ until, onDone }: { until: number; onDone?: () => void }) {
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((until - Date.now()) / 1000)));
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    // 看時鐘不數次數：分頁切走再回來也是對的
    const timer = setInterval(() => {
      const next = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setLeft(next);
      if (next > 0) return;
      clearInterval(timer);
      done.current?.();
    }, 250);
    return () => clearInterval(timer);
  }, [until]);
  return (
    // 報讀軟體只唸一次，不要每秒唸
    <Pill disabled aria-live="off" className="mt-4 w-full tabular-nums sm:max-w-none">
      {left} 秒後自動再試
    </Pill>
  );
}

/** 名稱在原地改：按鉛筆變成輸入框，Enter 或勾勾存、Esc 不改 */
function EditTitle({ title, problem, rename, onDone }: { title: string; onDone: () => void } & Rename) {
  const [text, setText] = useState(title);
  const [failed, setFailed] = useState<string | null>(null);
  const error = failed ?? problem(text);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        // portal 出來的表單，送出事件仍會往設定卡冒泡
        e.stopPropagation();
        if (error || !text.trim()) return;
        const reason = rename(text.trim());
        if (reason) setFailed(reason);
        else onDone();
      }}
    >
      <div className="flex items-center gap-1">
        <Input
          autoFocus
          aria-label="課程名稱"
          aria-invalid={!!error}
          value={text}
          maxLength={MAX_LESSON_TITLE}
          autoComplete="off"
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            setText(e.target.value);
            setFailed(null);
          }}
          className="bg-paper h-11 min-w-0 flex-1 text-base font-bold"
        />
        <IconButton type="submit" tip="儲存" label="儲存名稱" className="size-11" disabled={!!error || !text.trim()}>
          <Check className="size-5" aria-hidden />
        </IconButton>
      </div>
      {error && <p aria-live="polite" className="text-danger-ink mt-1 text-sm leading-[1.7]">{error}</p>}
    </form>
  );
}

/** 分享的視窗：左邊 QR code，右邊跟「我的教材」左欄同一套（標題、一列一列的小卡、黑色主按鈕）。手機改成上下。設定卡與課程清單共用 */
export function LinkCard({ title, unit, bank, link, note, rename, busy, onUpdate, onStop, onRetry, onClose }: {
  title: string;
  unit: ShareUnit;
  /** 用哪份題庫；沒有是示範題庫。不出題的單元不寫這一列 */
  bank?: string;
  link: LinkState;
  /** 內容改過了，連結還是舊的 */
  note?: string;
  /** 以下登入後才有。更新只在內容改過時給 */
  rename?: Rename;
  busy?: boolean;
  onUpdate?: () => void;
  onStop?: () => void;
  onRetry?: () => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  const failed = link.state === "failed";
  const value = "text-ink min-w-0 truncate px-3 font-bold";
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        // 一打開就反白網址、框起來很搶眼：先停在視窗本身，按 Tab 才進去
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        // 改名改到一半按 Esc 只取消改名。視窗在 document 上就先收到按鍵，輸入框裡擋不住
        onEscapeKeyDown={(e) => {
          if (!editing) return;
          e.preventDefault();
          setEditing(false);
        }}
        style={{ backgroundColor: STAGE_COLORS[0] }}
        className={cn("max-h-[94dvh] gap-0 overflow-y-auto rounded-3xl p-5 outline-none max-sm:w-[calc(100%-2rem)] sm:p-7", failed ? "max-w-md" : "max-w-lg md:max-w-[52rem]")}
      >
        {/* 遊戲頁外面沒有這一層，圖示鈕的說明泡泡要靠它 */}
        <IconTips>
          <div className={cn("grid gap-5 md:gap-8", !failed && "md:grid-cols-[23rem_minmax(0,1fr)]")}>
            {!failed && (
              <div className="mx-auto w-full max-w-[min(46dvh,23rem)] max-md:order-1 md:max-w-none">
                <QrCode text={link.state === "ok" ? link.url : null} alt="課程的 QR code" />
              </div>
            )}
            <div className="flex min-w-0 flex-col max-md:contents">
              <div className="pr-8 text-left">
                <div className={cn("flex items-start gap-1", editing && "sr-only")}>
                  <DialogTitle aria-label={`分享「${title}」`} className="text-h2 text-ink line-clamp-2 min-w-0 break-words">
                    {title}
                  </DialogTitle>
                  {rename && !editing && (
                    <IconButton tip="改名" label="改名" className="size-10" onClick={() => setEditing(true)}>
                      <Pencil className="size-4.5" aria-hidden />
                    </IconButton>
                  )}
                </div>
                {rename && editing && <EditTitle title={title} {...rename} onDone={() => setEditing(false)} />}
                <DialogDescription className="sr-only">QR code 與連結</DialogDescription>
              </div>
              {failed ? (
                <div className="mt-3">
                  <p aria-live="polite" className="text-danger-ink leading-[1.7]">
                    {link.reason}
                  </p>
                  {link.again && <Countdown key={link.again} until={link.again} onDone={onRetry} />}
                  {link.retry && !link.again && (
                    <Pill className="mt-4 w-full sm:max-w-none" onClick={onRetry}>
                      再試一次
                    </Pill>
                  )}
                </div>
              ) : (
                <div className="flex flex-1 flex-col max-md:order-2 md:pt-4">
                  <div className="bg-paper ring-ink/10 divide-ink/8 divide-y rounded-2xl text-sm ring-1">
                    <SideRow label="遊戲">
                      <span className={value}>{pages[unit].title}</span>
                    </SideRow>
                    {usesBank(unit) && (
                      <SideRow label="題庫">
                        <span className={value}>{bank ?? "示範題庫"}</span>
                      </SideRow>
                    )}
                    <SideRow label="連結">
                      <input
                        readOnly
                        aria-label="分享連結"
                        value={link.state === "ok" ? link.url : "產生中…"}
                        onFocus={(e) => e.currentTarget.select()}
                        className={cn("focus-visible:ring-ring h-9 min-w-0 flex-1 truncate rounded-full bg-transparent px-3 text-right font-bold outline-none focus-visible:ring-2", link.state === "ok" ? "text-ink" : "text-muted-foreground")}
                      />
                    </SideRow>
                    {link.state === "ok" && link.expiresAt && (
                      <SideRow label="失效日">
                        <span className={cn(value, "tabular-nums")}>{dayOf(link.expiresAt)}</span>
                      </SideRow>
                    )}
                    {onStop && (
                      <label className="block cursor-pointer">
                        <SideRow label={busy ? "處理中…" : "分享中"}>
                          <Switch aria-label="分享中" checked disabled={busy} onCheckedChange={onStop} className="mr-3" />
                        </SideRow>
                      </label>
                    )}
                  </div>
                  <div className="mt-auto space-y-2 pt-5">
                    {note && <p className="text-warning-ink px-1 text-sm leading-[1.7]">{note}</p>}
                    {onUpdate && (
                      <Pill soft className="w-full sm:max-w-none" disabled={busy} onClick={onUpdate}>
                        <RefreshCw className="size-5" aria-hidden />
                        更新內容
                      </Pill>
                    )}
                    <Pill className="w-full sm:max-w-none" disabled={link.state !== "ok"} onClick={() => link.state === "ok" && void copy(link.url)}>
                      {copied ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
                      {copied ? "已複製" : "複製連結"}
                    </Pill>
                  </div>
                </div>
              )}
            </div>
          </div>
        </IconTips>
      </DialogContent>
    </Dialog>
  );
}
