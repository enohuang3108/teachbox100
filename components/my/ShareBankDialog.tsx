"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/atoms/shadcn/dialog";
import { Input } from "@/components/atoms/shadcn/input";
import { Switch } from "@/components/atoms/shadcn/switch";
import { SignInButton } from "@/components/my/Account";
import { isAuthorName, MAX_AUTHOR, NO_NAME } from "@/lib/library/bank-code";
import { changeSharing } from "@/lib/library/follow";
import { useSync, useSyncState } from "@/lib/library/state";
import type { SavedBank } from "@/lib/questions/library";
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

/** 一份題庫的分享：代碼、連結、開關，與對方看到的名字。open 時才掛載 */
export function ShareBankDialog({ bank, onClose }: { bank: SavedBank; onClose: () => void }) {
  const { user, sharing } = useSyncState();
  const expired = useSync((s) => s.status === "expired");
  const mine = sharing.banks[bank.id];
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(sharing.author);
  const badName = !isAuthorName(name.trim());

  const change = async (what: Parameters<typeof changeSharing>[0]) => {
    setSaving(true);
    try {
      await changeSharing(what);
    } catch {
      toast.error("沒有改成，請檢查網路再試一次");
    }
    setSaving(false);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[94dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="line-clamp-2 pr-6 leading-snug">分享「{bank.title}」</DialogTitle>
          <DialogDescription>
            {!user || expired ? "登入後每份題庫都有一個代碼，別的老師輸入就能用。" : "拿到代碼的老師不用登入就能用。你改了題目，他們下次開始遊戲就是新的。"}
          </DialogDescription>
        </DialogHeader>
        {!user || expired ? (
          <SignInButton label={user ? "重新登入" : "登入 Google 同步教材"} className="h-12 w-full px-5 text-base" />
        ) : !mine ? (
          <p className="bg-muted text-ink-soft rounded-2xl px-4 py-3 text-sm">同步到帳號之後才有代碼，請等幾秒，或檢查網路。</p>
        ) : (
          <>
            <div className="space-y-3">
              <label className="flex cursor-pointer items-center justify-between gap-4">
                <span>
                  <span className="text-ink block text-base font-bold">{mine.open ? "分享中" : "沒有分享"}</span>
                  <span className="text-caption text-muted-foreground block">{mine.open ? "只有拿到代碼的人找得到。" : "代碼暫時不能用，已經加入的人留著最後一版。"}</span>
                </span>
                <Switch aria-label="分享這份題庫" checked={mine.open} disabled={saving} onCheckedChange={(open) => void change({ bankId: bank.id, open })} />
              </label>
              {mine.open && (
                <>
                  <output aria-label="代碼" className="bg-muted text-ink block rounded-2xl py-4 text-center font-mono text-4xl font-bold tracking-[0.2em] select-all">
                    {mine.code}
                  </output>
                  <div className="flex gap-2">
                    <CopyButton label="複製代碼" text={mine.code} />
                    <CopyButton label="複製連結" text={`${location.origin}/b/${mine.code}`} />
                  </div>
                </>
              )}
            </div>
            <form
              className="border-border space-y-1.5 border-t pt-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!badName) void change({ author: name.trim() });
              }}
            >
              <label htmlFor="author-name" className="text-ink block text-sm font-bold">
                對方看到的名字
              </label>
              <div className="flex gap-2">
                <Input id="author-name" value={name} maxLength={MAX_AUTHOR} onChange={(e) => setName(e.target.value)} placeholder={NO_NAME} autoComplete="off" className="h-10 rounded-xl" />
                <Button type="submit" variant="outline" disabled={saving || badName || name.trim() === sharing.author} className={cn("h-10 shrink-0 rounded-full px-5", PRESS)}>
                  {name.trim() === sharing.author && name ? "已存好" : "儲存"}
                </Button>
              </div>
              <p className={cn("text-caption", badName ? "text-danger-ink" : "text-muted-foreground")}>
                {badName ? "名字不能放電子郵件。" : "你的每份題庫都用這個名字，不會顯示 Google 帳號的名字和信箱。"}
              </p>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
