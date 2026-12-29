"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Input } from "@/components/atoms/shadcn/input";
import { SIDE_ACTION, SideRow } from "@/components/my/SideRow";
import { isAuthorName, isOfficialName, MAX_AUTHOR, NO_NAME } from "@/lib/library/bank-code";
import { changeSharing } from "@/lib/library/follow";
import { useSyncState } from "@/lib/library/state";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

/** 共享的題庫上顯示的作者，每份都用同一個。平常是一行字，按了才變成輸入框 */
export function AuthorName() {
  const author = useSyncState((s) => s.sharing.author);
  const [saving, setSaving] = useState(false);
  /** 正在改的字；null 是沒在改 */
  const [typed, setTyped] = useState<string | null>(null);

  if (typed === null)
    return (
      <SideRow label="共享題庫作者">
        <button type="button" aria-label={`改共享題庫作者，現在是${author || NO_NAME}`} onClick={() => setTyped(author)} className={SIDE_ACTION}>
          <span className="truncate">{author || NO_NAME}</span>
          <Pencil aria-hidden />
        </button>
      </SideRow>
    );

  const clean = typed.trim();
  const bad = !isAuthorName(clean);
  const save = async () => {
    if (clean === author) return setTyped(null);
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
      className="p-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!bad) void save();
      }}
    >
      <div className="flex gap-2">
        <Input
          autoFocus
          aria-label="共享題庫作者"
          aria-invalid={bad}
          value={typed}
          maxLength={MAX_AUTHOR}
          placeholder={NO_NAME}
          autoComplete="off"
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setTyped(null)}
          className="h-10 min-w-0 rounded-xl"
        />
        <Button type="submit" disabled={saving || bad} className="bg-ink text-paper hover:bg-ink/85 duration-press h-10 shrink-0 rounded-full px-5 font-bold transition-transform ease-out active:scale-[0.97]">
          儲存
        </Button>
      </div>
      {bad && (
        <p role="alert" className="text-caption text-danger-ink px-3 pt-1.5">
          {isOfficialName(clean) ? "這是官方題庫的名字，請換一個。" : "只能用文字、數字和常見標點。"}
        </p>
      )}
    </form>
  );
}
