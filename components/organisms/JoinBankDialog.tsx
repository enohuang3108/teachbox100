"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/atoms/shadcn/dialog";
import { Input } from "@/components/atoms/shadcn/input";
import { BankPreview, useBankPreview } from "@/components/molecules/BankPreview";
import { bankCodeFrom } from "@/lib/library/bank-code";
import { joinBank } from "@/lib/library/follow";
import { track } from "@/lib/track";
import { useState } from "react";
import { toast } from "sonner";

/** 輸入別的老師給的題庫代碼，先看是哪一份再加入。「我的教材」與遊戲設定共用；open 時才掛載 */
export function JoinBankDialog({ initial = "", onJoined, onClose }: { initial?: string; onJoined?: (id: string) => void; onClose: () => void }) {
  const [input, setInput] = useState(initial);
  const code = bankCodeFrom(input);
  const preview = useBankPreview(code);

  const join = () => {
    if (preview.state !== "ok") return;
    const id = joinBank(preview.bank);
    if (!id) return;
    track("join-bank", { questions: preview.bank.questions.length });
    toast(`已加入「${preview.bank.title}」`);
    onJoined?.(id);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>用題庫代碼加入</DialogTitle>
          <DialogDescription className="sr-only">輸入 6 碼題庫代碼或貼上連結</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            join();
          }}
        >
          <Input
            aria-label="題庫代碼"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="6 碼代碼或連結"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="text-ink h-12 rounded-xl font-mono text-lg md:text-lg placeholder:font-sans placeholder:text-base"
          />
          <BankPreview preview={preview} />
          <Button type="submit" disabled={preview.state !== "ok"} className="duration-press w-full rounded-full transition-transform ease-out active:scale-[0.97]">
            加入我的題庫
          </Button>
          {/* 另開分頁：設定頁留著，在那邊加入這邊馬上看得到 */}
          <a href="/my/shared" target="_blank" className="text-muted-foreground hover:text-ink focus-visible:ring-ring block rounded text-center text-sm underline decoration-1 underline-offset-4 outline-none focus-visible:ring-2">
            到共享題庫找
          </a>
        </form>
      </DialogContent>
    </Dialog>
  );
}
