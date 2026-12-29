"use client";

import { QrCode } from "@/components/atoms/QrCode";
import { Button } from "@/components/atoms/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/atoms/shadcn/dialog";
import { cn } from "@/lib/utils";
import { useState } from "react";

const PRESS = "transition-transform duration-press ease-out active:scale-[0.97]";
export type LinkState = { state: "loading" } | { state: "ok"; url: string; /** 沒登入的才有 */ expiresAt?: number } | { state: "failed"; reason: string; retry: boolean };

/** 分享的視窗：左邊 QR code，右邊名稱、連結與能做的事。手機改成上下。設定卡與課程清單共用 */
export function LinkCard({ title, detail, link, note, actions, onRetry, onClose }: {
  title: string;
  detail: string;
  link: LinkState;
  /** 連結下面的一句話：期限，或內容改過了 */
  note?: string;
  /** 登入後才有：更新、改名、停止分享 */
  actions?: { label: string; busy: boolean; strong?: boolean; onClick: () => void }[];
  onRetry?: () => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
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
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        // 一打開就反白網址、框起來很搶眼：先停在視窗本身，按 Tab 才進去
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        className="bg-card outline-none max-h-[94dvh] max-w-2xl gap-0 overflow-y-auto rounded-2xl p-5 max-sm:w-[calc(100%-2rem)] sm:p-6"
      >
        <div className={cn("grid gap-5 sm:gap-7", !failed && "sm:grid-cols-[17rem_minmax(0,1fr)]")}>
          {!failed && (
            <div className="mx-auto w-full max-w-[min(46dvh,17rem)] max-sm:order-1">
              <QrCode text={link.state === "ok" ? link.url : null} alt="課程的 QR code" />
            </div>
          )}
          <div className="flex min-w-0 flex-col max-sm:contents">
            <div className="pr-8 text-left">
              <DialogTitle className="text-h3 text-ink line-clamp-2">分享「{title}」</DialogTitle>
              <DialogDescription className={cn("text-muted-foreground mt-1 text-sm leading-[1.7]", !detail && "sr-only")}>{detail || "QR code 與連結"}</DialogDescription>
            </div>
            <div className="mt-auto max-sm:order-2 sm:pt-6">
              <input
                readOnly
                aria-label="分享連結"
                value={link.state === "ok" ? link.url : link.state === "loading" ? "產生中…" : ""}
                onFocus={(e) => e.currentTarget.select()}
                className={cn("bg-paper ring-ink/15 focus-visible:ring-ring h-11 w-full truncate rounded-xl px-3 text-sm ring-1 outline-none focus-visible:ring-2", link.state === "ok" ? "text-ink" : "text-muted-foreground", failed && "hidden")}
              />
              {failed && link.retry ? (
                <Button size="lg" className={cn("w-full rounded-full font-bold", PRESS)} onClick={onRetry}>
                  再試一次
                </Button>
              ) : (
                !failed && (
                  <Button size="lg" className={cn("mt-2.5 w-full rounded-full font-bold", PRESS)} disabled={link.state !== "ok"} onClick={() => link.state === "ok" && void copy(link.url)}>
                    {copied ? "已複製" : "複製連結"}
                  </Button>
                )
              )}
              <p aria-live="polite" className={cn("text-sm leading-[1.7]", failed ? "text-danger-ink" : "text-muted-foreground", (failed || note) && "mt-2.5")}>
                {failed ? link.reason : link.state === "ok" && note}
              </p>
              {actions && (
                <div className="border-border mt-3 -mb-1 flex flex-wrap gap-1 border-t pt-2">
                  {actions.map(({ label, busy, strong, onClick }) => (
                    <Button key={label} variant="ghost" disabled={busy} onClick={onClick} className={cn("rounded-full px-3 font-bold", strong && "text-warning-ink", PRESS)}>
                      {label}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
