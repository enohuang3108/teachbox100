"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Switch } from "@/components/atoms/shadcn/switch";
import { LessonShareCard, StopSharing, useLessonLink } from "@/components/organisms/LessonShare";
import type { Lesson } from "@/lib/lessons/library";
import type { ShareUnit } from "@/lib/share/units";
import { cn } from "@/lib/utils";
import { QrCode } from "lucide-react";
import { useState } from "react";

const PILL = "text-ink hover:bg-sand h-9 rounded-full px-3 font-bold transition-[background-color,transform] active:scale-[0.97]";

/** 課程清單上每一堂的分享開關，跟題庫的共享同一套長相。登入才有：伺服器要知道連結是誰的，才收得回來 */
export function LessonLink({ lesson, unit }: { lesson: Lesson; unit: ShareUnit }) {
  const { link, saving, stale, save, stop } = useLessonLink(lesson, unit);
  const [showing, setShowing] = useState(false);
  const [closing, setClosing] = useState(false);
  const open = () => void save().then((ok) => ok && setShowing(true));

  return (
    <div className="border-ink/8 flex min-h-12 w-full flex-wrap items-center gap-x-3 gap-y-1 border-t py-1.5 pr-3 pl-5 text-sm">
      <label className="flex cursor-pointer items-center gap-2.5 py-1.5">
        <Switch aria-label={`分享${lesson.title}`} checked={!!link} disabled={saving} onCheckedChange={(on) => (on ? open() : setClosing(true))} />
        <span className={cn("font-bold", link ? "text-ink" : "text-muted-foreground")}>{saving ? "處理中…" : link ? "分享中" : "沒有分享"}</span>
      </label>
      {link && (
        <span className="ml-auto flex gap-1">
          {stale && (
            <Button variant="ghost" disabled={saving} onClick={open} className={cn(PILL, "text-warning-ink")}>
              更新內容
            </Button>
          )}
          <Button variant="ghost" aria-label={`${lesson.title}的 QR code 與連結`} onClick={() => setShowing(true)} className={PILL}>
            <QrCode className="size-4" aria-hidden />
            QR code
          </Button>
        </span>
      )}
      {showing && <LessonShareCard lesson={lesson} unit={unit} onClose={() => setShowing(false)} />}
      {closing && (
        <StopSharing
          onCancel={() => setClosing(false)}
          onConfirm={() => {
            setClosing(false);
            void stop();
          }}
        />
      )}
    </div>
  );
}
