"use client";

import { AccessMenu } from "@/components/my/AccessMenu";
import { AskPublic, BANK_LEVELS, FEW, LOCKED } from "@/components/my/BankAccess";
import { levelOf, MIN_SHARED, type Level } from "@/lib/library/bank-code";
import { changeSharing } from "@/lib/library/follow";
import { useSyncState } from "@/lib/library/state";
import { stored } from "@/lib/library/sync";
import type { BankDraft, SavedBank } from "@/lib/questions/library";
import { useState } from "react";
import { toast } from "sonner";

/** 編輯視窗裡這一份給誰用。按儲存才生效，取消就跟沒動過一樣；沒登入的沒有代碼，不顯示 */
export function useEditorSharing(initial: BankDraft, draft: Pick<SavedBank, "title" | "questions" | "off">) {
  const { user, sharing } = useSyncState();
  const share = user && initial.id ? sharing.banks[initial.id] : undefined;
  const [picked, setPicked] = useState<Level | null>(null);
  const [asking, setAsking] = useState(false);
  const now = levelOf(share);
  const level = picked ?? now;
  const few = draft.questions.length - draft.off.length < MIN_SHARED;
  const locked = LOCKED[share?.reason ?? ""];

  return {
    /** 現在別人就在用，存下去也還是：他們會跟著拿到新的 */
    live: now !== "private" && level !== "private",
    /** 跟現在不同才告訴伺服器。打開之前先等這次改的存進去，不然會先給別人改之前的樣子 */
    async apply(id: string) {
      if (!user || level === now) return;
      try {
        if (level !== "private" && !(await stored(id))) throw new Error("not stored");
        await changeSharing({ bankId: id, level });
      } catch {
        toast.error("給誰用沒有改成，請檢查網路再試一次");
      }
    },
    control: user && (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {locked ? <span className="text-warning-ink">{locked}</span> : <>
          {level === "public" && few && <span className="text-warning-ink">不到 {MIN_SHARED} 題，儲存後會停止公開</span>}
          <AccessMenu name="給誰用" level={level} levels={BANK_LEVELS} why={few ? FEW : {}} onPick={(next) => (next === "public" ? setAsking(true) : setPicked(next))} className="ring-ink/15 ring-1" />
        </>}
      </div>
    ),
    confirm: asking && (
      <AskPublic
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setPicked("public");
          setAsking(false);
        }}
      />
    ),
  };
}
