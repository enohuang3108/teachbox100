"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Input } from "@/components/atoms/shadcn/input";
import { isAuthorName, MAX_AUTHOR, NO_NAME } from "@/lib/library/bank-code";
import { changeSharing } from "@/lib/library/follow";
import { useSyncState } from "@/lib/library/state";
import { cn } from "@/lib/utils";
import { useId, useState } from "react";
import { toast } from "sonner";

/** 共享的題庫上顯示的名字，每份都用同一個。「我的教材」左欄與分享題庫的視窗共用 */
export function AuthorName({ className }: { className?: string }) {
  const id = useId();
  const author = useSyncState((s) => s.sharing.author);
  const [saving, setSaving] = useState(false);
  /** 沒動過就是 null，別台改了會跟著變 */
  const [typed, setTyped] = useState<string | null>(null);
  const name = typed ?? author;
  const clean = name.trim();
  const bad = !isAuthorName(clean);

  const save = async () => {
    setSaving(true);
    try {
      await changeSharing({ author: clean });
      setTyped(null);
    } catch {
      toast.error("名字沒有存好，請檢查網路再試一次");
    }
    setSaving(false);
  };

  return (
    <form
      className={cn("space-y-1.5", className)}
      onSubmit={(e) => {
        e.preventDefault();
        if (!bad && clean !== author) void save();
      }}
    >
      <label htmlFor={id} className="text-ink block text-sm font-bold">
        對方看到的名字
      </label>
      <div className="flex gap-2">
        <Input id={id} value={name} maxLength={MAX_AUTHOR} onChange={(e) => setTyped(e.target.value)} placeholder={NO_NAME} autoComplete="off" className="bg-paper h-10 min-w-0 rounded-xl" />
        <Button type="submit" variant="outline" disabled={saving || bad || clean === author} className="duration-press h-10 shrink-0 rounded-full px-5 transition-transform ease-out active:scale-[0.97]">
          {clean === author && clean ? "已存好" : "儲存"}
        </Button>
      </div>
      <p className={cn("text-caption", bad ? "text-danger-ink" : "text-muted-foreground")}>{bad ? "名字不能放電子郵件。" : "每份題庫都用這個名字，不會顯示你的 Google 姓名和信箱。"}</p>
    </form>
  );
}
