"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/atoms/shadcn/dialog";
import { Input } from "@/components/atoms/shadcn/input";
import { isAuthorName, MAX_AUTHOR, NO_NAME } from "@/lib/library/bank-code";
import { changeSharing } from "@/lib/library/follow";
import { useSyncState } from "@/lib/library/state";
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
  const author = useSyncState((s) => s.sharing.author);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(author);
  const clean = name.trim();
  const badName = !isAuthorName(clean);

  const save = async () => {
    setSaving(true);
    try {
      await changeSharing({ author: clean });
    } catch {
      toast.error("名字沒有存好，請檢查網路再試一次");
    }
    setSaving(false);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[94dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="line-clamp-2 pr-6 leading-snug">分享「{title}」</DialogTitle>
          <DialogDescription>傳給其他老師，不用登入就能加入。之後改成只有自己，他們會留著最後一版。</DialogDescription>
        </DialogHeader>
        <output aria-label="代碼" className="bg-muted text-ink block rounded-2xl py-4 text-center font-mono text-4xl font-bold tracking-[0.2em] select-all">
          {code}
        </output>
        <div className="flex gap-2">
          <CopyButton label="複製代碼" text={code} />
          <CopyButton label="複製連結" text={`${location.origin}/b/${code}`} />
        </div>
        <form
          className="border-border space-y-1.5 border-t pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!badName) void save();
          }}
        >
          <label htmlFor="author-name" className="text-ink block text-sm font-bold">
            對方看到的名字
          </label>
          <div className="flex gap-2">
            <Input id="author-name" value={name} maxLength={MAX_AUTHOR} onChange={(e) => setName(e.target.value)} placeholder={NO_NAME} autoComplete="off" className="h-10 rounded-xl" />
            <Button type="submit" variant="outline" disabled={saving || badName || clean === author} className={cn("h-10 shrink-0 rounded-full px-5", PRESS)}>
              {clean === author && clean ? "已存好" : "儲存"}
            </Button>
          </div>
          <p className={cn("text-caption", badName ? "text-danger-ink" : "text-muted-foreground")}>{badName ? "名字不能放電子郵件。" : "每份題庫都用這個名字，不會顯示你的 Google 姓名和信箱。"}</p>
        </form>
      </DialogContent>
    </Dialog>
  );
}
