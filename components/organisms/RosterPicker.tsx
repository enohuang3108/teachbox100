"use client";

import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { DiscardDialog } from "@/components/atoms/ConfirmDialog";
import { IconButton, IconTips } from "@/components/atoms/IconButton";
import { Button } from "@/components/atoms/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/atoms/shadcn/dialog";
import { Input } from "@/components/atoms/shadcn/input";
import { SyncButton } from "@/components/my/Account";
import { MAX_ROSTER, MAX_ROSTERS, parseNames, rosterError, useRosterLibrary, type RosterDraft } from "@/lib/rosters/library";
import { track } from "@/lib/track";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

/** 名單滿了就說明並回 true */
export function rosterFull() {
  const full = useRosterLibrary.getState().rosters.length >= MAX_ROSTERS;
  if (full) toast.error(`名單最多 ${MAX_ROSTERS} 份，先刪掉用不到的再新增`);
  return full;
}

const PRESS = "transition-transform duration-press ease-out active:scale-[0.97]";

/**
 * 名單框上面的「我的名單」：點一份就整份填進下面的框，鉛筆改那一份。
 * 框裡之後怎麼改都只影響這個工具，不會改到存好的那份。
 */
export function RosterPicker({ text, starter, onPick }: {
  /** 名單框現在的字 */
  text: string;
  /** 工具自帶的示範名單，新增名單時不帶進去 */
  starter: string;
  onPick: (text: string) => void;
}) {
  const { rosters, saveRoster, removeRoster } = useRosterLibrary();
  const [editing, setEditing] = useState<RosterDraft | null>(null);
  const current = parseNames(text).join("\n");

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-ink text-sm font-semibold">我的名單</p>
        <SyncButton href="/my/rosters" />
      </div>
      <div className="flex flex-wrap gap-2">
        <IconTips>
        {rosters.map((roster) => {
          const names = roster.names.join("\n");
          const active = names === current;
          return (
            <span key={roster.id} className={cn("flex max-w-full items-center rounded-full border", active ? "border-ink bg-secondary" : "border-border bg-background")}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onPick(names)}
                className={cn("focus-visible:ring-ring flex min-h-10 min-w-0 cursor-pointer items-center gap-2 rounded-full pl-4 text-sm outline-none focus-visible:ring-2", PRESS)}
              >
                <span className="text-ink truncate font-bold">{roster.title}</span>
                <span className="text-muted-foreground shrink-0 tabular-nums">{roster.names.length} 個</span>
              </button>
              <IconButton tip="編輯" label={`編輯${roster.title}`} onClick={() => setEditing(roster)}>
                <Pencil className="size-4" aria-hidden />
              </IconButton>
            </span>
          );
        })}
        </IconTips>
        <Button
          variant="outline"
          className={cn("h-10 rounded-full border-dashed", PRESS)}
          onClick={() => rosterFull() || setEditing({ title: "", names: current === parseNames(starter).join("\n") ? [] : parseNames(text) })}
        >
          <Plus className="size-4" aria-hidden />
          新增名單
        </Button>
      </div>
      {editing && (
        <RosterEditor
          initial={editing}
          others={rosters.filter((r) => r.id !== editing.id).map((r) => r.title)}
          onClose={() => setEditing(null)}
          onSave={(draft) => {
            track("save-roster", { names: draft.names.length });
            saveRoster(draft);
            onPick(draft.names.join("\n"));
            setEditing(null);
          }}
          onDelete={
            editing.id
              ? () => {
                  removeRoster(editing.id!);
                  setEditing(null);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

export function RosterEditor({ initial, others, onSave, onDelete, onClose }: {
  initial: RosterDraft;
  others: string[];
  onSave: (draft: RosterDraft) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(initial.title);
  const [text, setText] = useState(initial.names.join("\n"));
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const close = () => (title === initial.title && text === initial.names.join("\n") ? onClose() : setLeaving(true));
  const draft = { id: initial.id, title, names: parseNames(text) };
  const error = rosterError(draft, others);

  return (
    <Dialog open onOpenChange={(open) => !open && !leaving && close()}>
      <DialogContent className="bg-card max-h-[94dvh] max-w-md overflow-y-auto rounded-2xl">
        <DialogTitle className="text-h3 text-ink">{initial.id ? "編輯名單" : "新增名單"}</DialogTitle>
        <DialogDescription className="sr-only">名單的名稱與內容</DialogDescription>
        {leaving && <DiscardDialog onStay={() => setLeaving(false)} onLeave={onClose} />}
        <label className="flex flex-col gap-1.5">
          <span className="text-ink text-sm font-semibold">名單名稱</span>
          <Input value={title} maxLength={MAX_TITLE} placeholder="例如：三年二班、獎品" onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="flex justify-between text-sm">
            <span className="text-ink font-semibold">內容，一行一個</span>
            <span className="text-caption text-muted-foreground tabular-nums">
              {draft.names.length}／{MAX_ROSTER}
            </span>
          </span>
          <textarea
            value={text}
            rows={10}
            spellCheck={false}
            onChange={(e) => setText(e.target.value)}
            className="border-border bg-background text-ink focus-visible:ring-ring w-full resize-y rounded-2xl border px-4 py-3 text-base leading-[1.75] focus-visible:ring-2 focus-visible:outline-none"
          />
        </label>
        {tried && error && <p role="alert" className="bg-danger-soft text-danger-ink rounded-xl px-4 py-3 text-sm">{error}</p>}
        <div className="flex items-center justify-between gap-2">
          {onDelete ? (
            <Button variant="ghost" className="text-danger-ink rounded-full" onClick={() => (confirming ? onDelete() : setConfirming(true))}>
              {confirming ? "確定刪除" : "刪除"}
            </Button>
          ) : (
            <span />
          )}
          <Button
            size="lg"
            className={cn("rounded-full", PRESS)}
            onClick={() => {
              setTried(true);
              if (!error) onSave(draft);
            }}
          >
            儲存
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
const MAX_TITLE = 20;
