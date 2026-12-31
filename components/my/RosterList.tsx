"use client";

import { IconButton } from "@/components/atoms/IconButton";
import { MyPage, RemoveDialog, toastRemoved } from "@/components/my/MyPage";
import { Pill } from "@/components/my/Pill";
import { RosterEditor, rosterFull } from "@/components/organisms/RosterPicker";
import { OnlyHere } from "@/components/my/AccessMenu";
import { noteRestored, useSync } from "@/lib/library/state";
import { MAX_ROSTERS, useRosterLibrary, type Roster, type RosterDraft } from "@/lib/rosters/library";
import { track } from "@/lib/track";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

export function RosterList() {
  const { rosters, saveRoster, removeRoster } = useRosterLibrary();
  const [editing, setEditing] = useState<RosterDraft | null>(null);
  const over = useSync((s) => s.over);
  const id = editing?.id;
  /** 正在問要不要刪除的那一份 */
  const [removing, setRemoving] = useState<Roster | null>(null);

  const remove = (roster: Roster) => {
    const at = rosters.findIndex((r) => r.id === roster.id);
    removeRoster(roster.id);
    toastRemoved(roster.title, () => useRosterLibrary.setState((s) => ({ rosters: s.rosters.toSpliced(at, 0, noteRestored("roster", roster)) })));
  };

  return (
    <>
      <MyPage
        what="名單"
        count={rosters.length}
        max={MAX_ROSTERS}
        unit="份"
        empty={{ image: "/images/covers/cutout/class-roster.webp", title: "還沒有名單" }}
        actions={
          <Pill onClick={() => rosterFull() || setEditing({ title: "", names: [] })}>
            <Plus className="size-5" aria-hidden />
            新增名單
          </Pill>
        }
      >
        <ul className="space-y-2.5">
          {rosters.map((roster) => (
            <li key={roster.id} className="bg-paper ring-ink/10 has-[button:hover]:ring-ink/30 duration-hover flex items-center rounded-2xl ring-1 transition-shadow">
              <button
                type="button"
                aria-label={`編輯${roster.title}`}
                onClick={() => setEditing(roster)}
                className="focus-visible:ring-ring min-w-0 flex-1 cursor-pointer rounded-2xl py-4 pl-5 text-left outline-none focus-visible:ring-2 md:pl-6"
              >
                <span className="flex items-baseline gap-3">
                  <span className="text-h3 flex min-w-0 items-center gap-2">
                    <span className="truncate">{roster.title}</span>
                    {over.includes(`roster:${roster.id}`) && <OnlyHere />}
                  </span>
                  <span className="text-caption text-ink-soft shrink-0 font-bold tabular-nums">{roster.names.length} 個</span>
                </span>
                <span className="text-body text-ink-soft mt-1 line-clamp-2">{roster.names.join("、")}</span>
              </button>
              {/* 跟左邊整塊做一樣的事，給用滑鼠的人看得到；報讀軟體與 Tab 只停一次 */}
              <IconButton tip="編輯" label={`編輯${roster.title}`} aria-hidden tabIndex={-1} className="ml-2 size-11" onClick={() => setEditing(roster)}>
                <Pencil className="size-5" aria-hidden />
              </IconButton>
              <IconButton tip="刪除" label={`刪除${roster.title}`} className="mr-2 size-11" onClick={() => setRemoving(roster)}>
                <Trash2 className="size-5" aria-hidden />
              </IconButton>
            </li>
          ))}
        </ul>
      </MyPage>
      {removing && (
        <RemoveDialog
          title={removing.title}
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            setRemoving(null);
            remove(removing);
          }}
        />
      )}
      {editing && (
        <RosterEditor
          initial={editing}
          others={rosters.filter((r) => r.id !== id).map((r) => r.title)}
          onClose={() => setEditing(null)}
          onSave={(draft) => {
            track("save-roster", { names: draft.names.length });
            saveRoster(draft);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}
