"use client";

import { QrCode } from "@/components/atoms/QrCode";
import { Button } from "@/components/atoms/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/atoms/shadcn/dialog";
import { cn } from "@/lib/utils";
import { useState } from "react";

const PRESS = "transition-transform duration-press ease-out active:scale-[0.97]";
export type LinkState = { state: "loading" } | { state: "ok"; url: string; expiresAt: number } | { state: "failed"; reason: string; retry: boolean };
const untilDate = (ms: number) => new Date(ms).toLocaleDateString("zh-TW", { year: "numeric", month: "long", day: "numeric" });

/** 分享的視窗：QR code、連結、複製、期限。設定卡與課程清單共用 */
export function LinkCard({ title, detail, link, onRetry, onClose }: { title: string; detail: string; link: LinkState; onRetry?: () => void; onClose: () => void }) {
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
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[94dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="line-clamp-2 pr-6 leading-snug">分享「{title}」</DialogTitle>
          <DialogDescription>{detail}</DialogDescription>
        </DialogHeader>
        {link.state !== "failed" && (
          <div className="mx-auto w-full max-w-[min(50dvh,20rem)]">
            <QrCode text={link.state === "ok" ? link.url : null} alt="課程的 QR code" />
          </div>
        )}
        <div className="space-y-1.5">
          <div className="flex gap-2">
            <input
              readOnly
              aria-label="分享連結"
              value={link.state === "ok" ? link.url : link.state === "loading" ? "產生中…" : ""}
              onFocus={(e) => e.currentTarget.select()}
              className={cn("bg-muted focus-visible:ring-ring h-10 min-w-0 flex-1 truncate rounded-xl px-3 text-sm outline-none focus-visible:ring-2", link.state === "ok" ? "text-ink" : "text-muted-foreground")}
            />
            {link.state === "failed" && link.retry ? (
              <Button className={cn("shrink-0 rounded-full", PRESS)} onClick={onRetry}>
                再試一次
              </Button>
            ) : (
              <Button className={cn("w-20 shrink-0 rounded-full", PRESS)} disabled={link.state !== "ok"} onClick={() => link.state === "ok" && void copy(link.url)}>
                {copied ? "已複製" : "複製"}
              </Button>
            )}
          </div>
          <p aria-live="polite" className={cn("min-h-5 text-sm", link.state === "failed" ? "text-danger-ink" : "text-muted-foreground")}>
            {link.state === "failed" && link.reason}
            {link.state === "ok" && `${untilDate(link.expiresAt)}前可以打開`}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
