"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { changeSharing } from "@/lib/library/follow";
import { useSyncState } from "@/lib/library/state";
import { useState } from "react";
import { toast } from "sonner";

/** 登入時沒問到的（之前就登入著、或那次沒存成）：回答之前題庫都只有自己，在清單上面問 */
export function AskShare() {
  const { sharing } = useSyncState();
  const [saving, setSaving] = useState(false);
  const change = async (byDefault: boolean) => {
    setSaving(true);
    try {
      await changeSharing({ byDefault });
    } catch {
      toast.error("沒有改成，請檢查網路再試一次");
    }
    setSaving(false);
  };
  // 同步過才知道答過沒有；還沒同步時一份代碼都沒有
  if (sharing.byDefault !== null || !Object.keys(sharing.banks).length) return null;
  return (
    <div className="bg-sand mb-4 rounded-2xl px-5 py-4 md:px-6">
      <p className="text-h3">讓其他老師也能用你的題庫？</p>
      <p className="text-body text-ink-soft mt-1">題庫會放進共享題庫，其他老師搜尋得到。每份都能改成只有自己，名單不會公開。</p>
      <div className="mt-3 flex gap-2">
        <Button disabled={saving} onClick={() => void change(true)} className="bg-ink text-paper hover:bg-ink/85 h-11 rounded-full px-5 font-bold transition-[background-color,transform] active:scale-[0.97]">
          放進共享題庫
        </Button>
        <Button variant="ghost" disabled={saving} onClick={() => void change(false)} className="hover:bg-ink/5 h-11 rounded-full px-5 font-bold transition-[background-color,transform] active:scale-[0.97]">
          先不要
        </Button>
      </div>
    </div>
  );
}
