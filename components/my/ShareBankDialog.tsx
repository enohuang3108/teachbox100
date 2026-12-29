"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/atoms/shadcn/dialog";
import { AuthorName } from "@/components/my/AuthorName";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { toast } from "sonner";

const PRESS = "transition-transform duration-press ease-out active:scale-[0.97]";

function CopyButton({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      className={cn("h-11 flex-1 rounded-full font-bold", PRESS)}
      onClick={() =>
        navigator.clipboard
          .writeText(text)
          .then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          })
          .catch(() => toast.error("瀏覽器不讓複製，請自己抄下來"))
      }
    >
      {copied ? "已複製" : label}
    </Button>
  );
}

/** 共享中的一份題庫：代碼、連結，與對方看到的名字。open 時才掛載 */
export function ShareBankDialog({ title, code, onClose }: { title: string; code: string; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[94dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="line-clamp-2 pr-6 leading-snug">分享「{title}」</DialogTitle>
          <DialogDescription>已經加入的老師，會留著最後一版。</DialogDescription>
        </DialogHeader>
        <output aria-label="代碼" className="bg-muted text-ink block rounded-2xl py-4 text-center font-mono text-4xl font-bold tracking-[0.2em] select-all">
          {code}
        </output>
        <div className="flex gap-2">
          <CopyButton label="複製代碼" text={code} />
          <CopyButton label="複製連結" text={`${location.origin}/b/${code}`} />
        </div>
        <AuthorName className="border-border border-t pt-4" />
      </DialogContent>
    </Dialog>
  );
}
