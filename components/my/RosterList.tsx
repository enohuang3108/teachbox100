"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { MyList } from "@/components/my/MyList";
import { RosterEditor, rosterFull } from "@/components/organisms/RosterPicker";
import { MAX_ROSTERS, useRosterLibrary, type RosterDraft } from "@/lib/rosters/library";
import { track } from "@/lib/track";
import { cn } from "@/lib/utils";
import { Plus } from "lucide-react";
import { useState } from "react";

const PRESS = "transition-transform duration-press ease-out active:scale-[0.97]";

export function RosterList() {
  const { rosters, saveRoster, removeRoster } = useRosterLibrary();
  const [editing, setEditing] = useState<RosterDraft | null>(null);
  const id = editing?.id;

  return (
    <>
      <MyList
        description="轉盤、扭蛋機、爬格子、計分板都能選。"
        empty="還沒有班級。按「新增班級」，把學生姓名一行一個貼進來。"
        count={rosters.length}
        max={MAX_ROSTERS}
        actions={
          <Button className={cn("rounded-full font-bold", PRESS)} onClick={() => rosterFull() || setEditing({ title: "", names: [] })}>
            <Plus className="size-4" aria-hidden />
            新增班級
          </Button>
        }
      >
        <ul className="grid gap-3 sm:grid-cols-2">
          {rosters.map((roster) => (
            <li key={roster.id}>
              <button
                type="button"
                aria-label={`編輯${roster.title}`}
                onClick={() => setEditing(roster)}
                className={cn("border-border bg-card hover:bg-accent focus-visible:ring-ring flex h-full flex-col w-full cursor-pointer rounded-2xl border px-5 py-4 text-left outline-none focus-visible:ring-2", PRESS)}
              >
                <span className="flex w-full items-baseline justify-between gap-3">
                  <span className="text-h3 text-ink truncate">{roster.title}</span>
                  <span className="text-caption text-muted-foreground shrink-0 tabular-nums">{roster.names.length} 人</span>
                </span>
                <span className="text-body text-muted-foreground mt-1 line-clamp-2">{roster.names.join("、")}</span>
              </button>
            </li>
          ))}
        </ul>
      </MyList>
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
          onDelete={
            id
              ? () => {
                  removeRoster(id);
                  setEditing(null);
                }
              : undefined
          }
        />
      )}
    </>
  );
}
