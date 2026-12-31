"use client";

import { SIDE_ACTION, SideRow } from "@/components/my/SideRow";
import { isAuthorName, isOfficialName, MAX_AUTHOR, NO_NAME } from "@/lib/library/bank-code";
import { changeSharing } from "@/lib/library/follow";
import { useSyncState } from "@/lib/library/state";
import { Check, Pencil } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

/** 給別人的題庫上顯示的作者，每份都用同一個。平常是一行字，按了才變成輸入框 */
export function AuthorName() {
  const author = useSyncState((s) => s.sharing.author);
  const [saving, setSaving] = useState(false);
  /** 正在改的字；null 是沒在改 */
  const [typed, setTyped] = useState<string | null>(null);

  const clean = (typed ?? "").trim();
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
    <div>
      <SideRow label="作者名稱">
        {typed === null ? (
          <button type="button" aria-label={`改作者名稱，現在是${author || NO_NAME}`} onClick={() => setTyped(author)} className={SIDE_ACTION}>
            <span className="truncate">{author || NO_NAME}</span>
            <Pencil aria-hidden />
          </button>
        ) : (
          // 高度、內距跟 SIDE_ACTION 一樣，按下鉛筆時字與圖示留在原地
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!bad) void save();
            }}
            className="bg-sand text-ink focus-within:ring-ring flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full px-3 font-bold focus-within:ring-2"
          >
            <input
              autoFocus
              aria-label="作者名稱"
              aria-invalid={bad}
              value={typed}
              maxLength={MAX_AUTHOR}
              placeholder={NO_NAME}
              autoComplete="off"
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setTyped(null)}
              className="placeholder:text-muted-foreground w-full min-w-0 bg-transparent text-right outline-none"
            />
            <button
              type="submit"
              aria-label="儲存"
              disabled={saving || bad}
              className="focus-visible:ring-ring duration-press -m-2.5 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full outline-none transition-transform ease-out focus-visible:ring-2 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Check aria-hidden className="size-4" />
            </button>
          </form>
        )}
      </SideRow>
      {typed !== null && bad && (
        <p role="alert" className="text-caption text-danger-ink px-5 pb-2 text-right">
          {isOfficialName(clean) ? "這是網站的名字，請換一個。" : "只能用文字、數字和常見標點。"}
        </p>
      )}
    </div>
  );
}
