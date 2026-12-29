"use client";

import { ConfirmDialog } from "@/components/atoms/ConfirmDialog";
import { Button } from "@/components/atoms/shadcn/button";
import { Switch } from "@/components/atoms/shadcn/switch";
import { PlayCount } from "@/components/molecules/PlayCount";
import { MIN_SHARED, type HoldReason, type Sharing } from "@/lib/library/bank-code";
import { changeSharing } from "@/lib/library/follow";
import { namesIn } from "@/lib/library/names";
import type { SavedBank } from "@/lib/questions/library";
import { useRosterLibrary } from "@/lib/rosters/library";
import { cn } from "@/lib/utils";
import { Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

/** 系統沒有自動共享的原因；自己選的不用解釋 */
export const WHY = { names: "有學生姓名", copied: "跟原本的一樣", small: `滿 ${MIN_SHARED} 題才能共享`, hidden: "有人檢舉，管理者還在看", removed: "內容有問題，不能共享" } satisfies Partial<Record<HoldReason, string>>;

/** 清單上每一份的共享開關：共享中，或只有自己 */
export function SharingRow({ bank, share, onCode }: { bank: SavedBank; share: Sharing["banks"][string]; onCode: () => void }) {
  const [saving, setSaving] = useState(false);
  const [names, setNames] = useState<string[]>([]);
  const removed = share.reason === "removed";
  const hidden = share.reason === "hidden";
  /** 要等管理者，自己打不開 */
  const locked = removed || hidden;
  /** 共享中的還關得掉 */
  const few = !share.open && bank.questions.length - bank.off.length < MIN_SHARED;
  const why = few && !locked ? WHY.small : !share.open && share.reason ? (WHY as Partial<Record<HoldReason, string>>)[share.reason] : undefined;

  const change = async (open: boolean, seen?: string[]) => {
    setNames([]);
    setSaving(true);
    try {
      const now = await changeSharing({ bankId: bank.id, open, ...(seen && { names: seen }) });
      // 名單在別台剛改過：伺服器看到的名字比這台多
      if (open && !now.banks[bank.id]?.open) toast.error(["hidden", "removed"].includes(now.banks[bank.id]?.reason ?? "") ? "這份內容被檢舉或下架，現在不能共享" : "題庫裡有名單上的學生姓名，請重新整理再看一次");
    } catch {
      toast.error("沒有改成，請檢查網路再試一次");
    }
    setSaving(false);
  };

  const toggle = (open: boolean) => {
    const found = open ? namesIn(bank, useRosterLibrary.getState().rosters.flatMap((r) => r.names)) : [];
    if (found.length) setNames(found);
    else void change(open);
  };

  return (
    <div className="border-ink/8 flex min-h-12 w-full flex-wrap items-center gap-x-3 gap-y-1 border-t py-1.5 pr-3 pl-5 text-sm md:pl-6">
      <label className="flex cursor-pointer items-center gap-2.5 py-1.5">
        <Switch aria-label={`共享${bank.title}`} checked={share.open} disabled={saving || locked || few} onCheckedChange={toggle} />
        <span className={cn("font-bold", share.open ? "text-ink" : "text-muted-foreground")}>{removed ? "已下架" : hidden ? "已隱藏" : share.open ? "共享中" : "只有自己"}</span>
      </label>
      {share.open && <PlayCount n={share.plays} className="text-ink-soft font-bold" />}
      {why && <span className={cn(share.reason === "names" || locked ? "text-warning-ink" : "text-muted-foreground")}>{why}</span>}
      {share.open && (
        <Button variant="ghost" onClick={onCode} aria-label={`分享${bank.title}，代碼 ${share.code}`} className="text-ink hover:bg-sand ml-auto h-9 rounded-full px-3 font-bold transition-[background-color,transform] active:scale-[0.97]">
          <Share2 className="size-4" aria-hidden />
          <span className="font-mono text-base tracking-widest">{share.code}</span>
        </Button>
      )}
      {names.length > 0 && (
        <ConfirmDialog
          open
          title="題庫裡有學生姓名"
          description={`${names.join("、")}也在你的名單上。共享之後，其他老師都看得到。`}
          cancel="先不要"
          confirm="還是共享"
          onCancel={() => setNames([])}
          onConfirm={() => void change(true, names)}
        />
      )}
    </div>
  );
}
