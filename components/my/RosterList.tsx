"use client";

import { MyPage, toastRemoved } from "@/components/my/MyPage";
import { Pill } from "@/components/my/Pill";
import { RosterEditor, rosterFull } from "@/components/organisms/RosterPicker";
import { OnlyHere } from "@/components/my/AccessMenu";
import { noteRestored, useSync } from "@/lib/library/state";
import { MAX_ROSTERS, useRosterLibrary, type RosterDraft } from "@/lib/rosters/library";
import { track } from "@/lib/track";
import { Plus } from "lucide-react";
import { useState } from "react";

export function RosterList() {
  const { rosters, saveRoster, removeRoster } = useRosterLibrary();
  const [editing, setEditing] = useState<RosterDraft | null>(null);
  const over = useSync((s) => s.over);
  const id = editing?.id;

  const remove = () => {
    const at = rosters.findIndex((r) => r.id === id);
    const roster = rosters[at];
    setEditing(null);
    removeRoster(roster.id);
    toastRemoved(roster.title, () => useRosterLibrary.setState((s) => ({ rosters: s.rosters.toSpliced(at, 0, noteRestored("roster", roster)) })));
  };

  return (
    <>
      <MyPage
        what="名單"
        count={rosters.length}
        max={MAX_ROSTERS}
        unit="班"
        empty={{ image: "/images/covers/cutout/class-roster.webp", title: "還沒有班級" }}
        actions={
          <Pill onClick={() => rosterFull() || setEditing({ title: "", names: [] })}>
            <Plus className="size-5" aria-hidden />
            新增班級
          </Pill>
        }
      >
        <ul className="space-y-2.5">
          {rosters.map((roster) => (
            <li key={roster.id}>
              <button
                type="button"
                aria-label={`編輯${roster.title}`}
                onClick={() => setEditing(roster)}
                className="bg-paper ring-ink/10 hover:ring-ink/30 focus-visible:ring-ring duration-hover w-full cursor-pointer rounded-2xl px-5 py-4 text-left ring-1 transition-[box-shadow,transform] outline-none focus-visible:ring-2 active:scale-[0.99] md:px-6"
              >
                <span className="flex items-baseline justify-between gap-4">
                  <span className="text-h3 flex min-w-0 items-center gap-2">
                    <span className="truncate">{roster.title}</span>
                    {over.includes(`roster:${roster.id}`) && <OnlyHere />}
                  </span>
                  <span className="text-caption shrink-0 font-bold tabular-nums">{roster.names.length} 人</span>
                </span>
                <span className="text-body text-ink-soft mt-1 line-clamp-2">{roster.names.join("、")}</span>
              </button>
            </li>
          ))}
        </ul>
      </MyPage>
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
          onDelete={id ? remove : undefined}
        />
      )}
    </>
  );
}
