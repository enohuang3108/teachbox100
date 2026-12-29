"use client";

import { ConfirmDialog } from "@/components/atoms/ConfirmDialog";
import { Switch } from "@/components/atoms/shadcn/switch";
import { WHY } from "@/components/my/SharingRow";
import { MIN_SHARED } from "@/lib/library/bank-code";
import { changeSharing } from "@/lib/library/follow";
import { stored } from "@/lib/library/sync";
import { namesIn } from "@/lib/library/names";
import { useSyncState } from "@/lib/library/state";
import { fingerprint, useQuestionLibrary, type BankDraft, type SavedBank } from "@/lib/questions/library";
import { useRosterLibrary } from "@/lib/rosters/library";
import { cn } from "@/lib/utils";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

/** 編輯視窗裡這一份要不要共享。按儲存才生效，取消就跟沒動過一樣 */
export function useEditorSharing(initial: BankDraft, draft: Pick<SavedBank, "title" | "questions" | "off">) {
  const { user, sharing } = useSyncState();
  const share = user && initial.id ? sharing.banks[initial.id] : undefined;
  const [picked, setPicked] = useState<boolean | null>(null);
  /** 老師看過、確定可以放的姓名；之後才打進題目的不算，伺服器會收回並說一聲 */
  const [agreed, setAgreed] = useState<string[]>([]);
  const [asking, setAsking] = useState(false);
  const rosters = useRosterLibrary((s) => s.rosters);
  const names = namesIn(draft, rosters.flatMap((r) => r.names));
  const enough = draft.questions.length - draft.off.length >= MIN_SHARED;
  /** 沒去動它的話，照現在的內容存下去伺服器會怎麼判斷：題數補到了、內容改過了、姓名拿掉了，都會自己變成共享 */
  const untouched = () => {
    if (!share) return !initial.private && sharing.byDefault !== false;
    if (share.open) return true;
    if (!["small", "copied", "names"].includes(share.reason ?? "")) return false;
    return !initial.private && sharing.byDefault === true && enough && names.length === 0 && initial.copied !== fingerprint(draft.questions);
  };
  /** 老師要不要共享；題數不夠時先不開，選的還是記著 */
  const wanted = picked ?? untouched();
  const on = wanted && enough;
  /** 新增的跟自己的另一份同名，會存成那一份：那份可能正在共享，要照這裡顯示的為準 */
  const collides = useQuestionLibrary((s) => !initial.id && s.banks.some((b) => !b.from && b.title === draft.title.trim()));

  return {
    /** 現在就在共享，存下去也還是：別的老師會跟著拿到新的 */
    live: !!share?.open && on,
    /** 跟著題庫存的選擇：還沒登入、還沒同步的也記得住 */
    private: picked === null ? (share?.open ? undefined : collides && !wanted ? true : initial.private) : picked ? undefined : (true as const),
    /** 已經有代碼的要另外告訴伺服器。打開之前先等這次改的存進去，不然會先公開改之前的樣子 */
    async apply(id: string) {
      // 新增的還沒有代碼：選只有自己的跟著題庫走（private），選共享的要另外說，預設不共享的老師才開得起來
      if (!user || picked === null || (share ? picked === share.open : !picked)) return;
      try {
        if (picked && !(await stored(id))) throw new Error("not stored");
        await changeSharing({ bankId: id, open: picked, ...(picked && { names: agreed }) });
      } catch {
        toast.error("共享沒有改成，請檢查網路再試一次");
      }
    },
    control: <EditorSharing on={on} signedIn={!!user} share={share} names={names} few={!enough} onChange={(next) => {
      setAgreed([]);
      if (next && names.length) setAsking(true);
      else setPicked(next);
    }} />,
    confirm: asking && (
      <ConfirmDialog
        open
        title="題庫裡有學生姓名"
        description={`${names.join("、")}也在你的名單上。共享之後，其他老師都看得到。`}
        cancel="先不要"
        confirm="還是共享"
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAgreed(names);
          setPicked(true);
          setAsking(false);
        }}
      />
    ),
  };
}

function EditorSharing({ on, signedIn, share, names, few, onChange }: {
  on: boolean;
  signedIn: boolean;
  share?: { code: string; open: boolean; reason: keyof typeof WHY | "private" | "unasked" | null };
  names: string[];
  /** 題數還不夠共享 */
  few: boolean;
  onChange: (on: boolean) => void;
}) {
  const [copied, setCopied] = useState(false);
  const locked = share?.reason === "hidden" || share?.reason === "removed";
  const note = locked ? WHY[share.reason as "hidden" | "removed"] : on && names.length ? `有學生姓名：${names.slice(0, 3).join("、")}${names.length > 3 ? `等 ${names.length} 人` : ""}` : few ? (share?.open ? `不到 ${MIN_SHARED} 題，儲存後會停止共享` : WHY.small) : !on && share?.reason && share.reason in WHY ? WHY[share.reason as keyof typeof WHY] : null;
  const copy = (code: string) =>
    navigator.clipboard
      .writeText(code)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => toast.error("瀏覽器不讓複製，請自己抄下來"));

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      {note && <span className={(on && names.length) || locked ? "text-warning-ink" : "text-muted-foreground"}>{note}</span>}
      {share?.open && on && (
        <button
          type="button"
          aria-label={`複製代碼 ${share.code}`}
          onClick={() => void copy(share.code)}
          className="bg-sand text-ink hover:bg-ink/10 focus-visible:ring-ring duration-hover flex h-9 cursor-pointer items-center gap-2 rounded-full px-3.5 font-mono text-base font-bold tracking-widest transition-[background-color,transform] outline-none focus-visible:ring-2 active:scale-[0.97]"
        >
          {share.code}
          {copied ? <Check className="text-success-ink size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        </button>
      )}
      <label className={cn("flex items-center gap-2.5 py-1 font-bold", locked || few ? "text-muted-foreground" : "text-ink cursor-pointer")}>
        {signedIn ? "共享" : "登入後共享"}
        <Switch checked={on} disabled={locked || few} onCheckedChange={onChange} />
      </label>
    </div>
  );
}
