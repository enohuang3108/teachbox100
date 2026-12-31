"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/atoms/shadcn/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/atoms/shadcn/radio-group";
import { SignInButton } from "@/components/my/Account";
import { isNote, MAX_NOTE, REASONS, type PublicBank, type Reason } from "@/lib/library/public";
import { reportBank } from "@/lib/library/public-client";
import { useSync, useSyncState } from "@/lib/library/state";
import { SELECTED_OPTION } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { toast } from "sonner";

/** 檢舉共享題庫裡的一份。open 時才掛載 */
export function ReportDialog({ bank, onClose }: { bank: PublicBank; onClose: () => void }) {
  const user = useSyncState((s) => s.user);
  const expired = useSync((s) => s.status === "expired");
  const [reason, setReason] = useState<Reason | null>(null);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const ready = user && !expired;

  const send = async () => {
    if (!reason || !isNote(note.trim())) return;
    setSending(true);
    try {
      await reportBank(bank.code, reason, note.trim());
      toast("收到檢舉了，謝謝");
      onClose();
    } catch {
      toast.error("沒有送出，請檢查網路再試一次");
      setSending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="line-clamp-2 pr-6 leading-snug">檢舉「{bank.title}」</DialogTitle>
          <DialogDescription>{ready ? "作者不會知道是誰檢舉的。" : "登入後才能檢舉。"}</DialogDescription>
        </DialogHeader>
        {!ready ? (
          <SignInButton label={user ? "重新登入" : "登入 Google"} className="h-12 w-full px-5 text-base" />
        ) : (
          <>
            <RadioGroup aria-label="原因" value={reason ?? ""} onValueChange={(v) => setReason(v as Reason)} className="gap-2">
              {Object.entries(REASONS).map(([key, label]) => (
                <label key={key} htmlFor={`reason-${key}`} className={cn("duration-hover flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-base transition-colors", SELECTED_OPTION)}>
                  <RadioGroupItem value={key} id={`reason-${key}`} />
                  {label}
                </label>
              ))}
            </RadioGroup>
            <label className="block space-y-1.5">
              <span className="text-ink block text-sm font-bold">哪裡有問題</span>
              <textarea value={note} maxLength={MAX_NOTE} onChange={(e) => setNote(e.target.value)} placeholder="例如：第 3 題的答案錯了。請不要寫出學生姓名" className="border-input bg-card focus-visible:ring-ring placeholder:text-muted-foreground min-h-24 w-full resize-none rounded-xl border px-3 py-2 text-base leading-[1.7] outline-none focus-visible:ring-2" />
            </label>
            <Button disabled={!reason || !isNote(note.trim()) || sending} onClick={() => void send()} className="duration-press w-full rounded-full transition-transform ease-out active:scale-[0.97]">
              送出檢舉
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
