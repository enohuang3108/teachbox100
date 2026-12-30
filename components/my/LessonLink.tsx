"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { AccessMenu, AccessRow, LESSON_LEVELS, ROW_ACTION } from "@/components/my/AccessMenu";
import { LessonShareCard, StopSharing, useLessonLink } from "@/components/organisms/LessonShare";
import type { Lesson } from "@/lib/lessons/library";
import type { ShareUnit } from "@/lib/share/units";
import { cn } from "@/lib/utils";
import { QrCode } from "lucide-react";
import { useState } from "react";

/** 課程清單上每一堂給誰用，跟題庫同一個長相。登入才有：伺服器要知道連結是誰的，才收得回來 */
export function LessonLink({ lesson, unit }: { lesson: Lesson; unit: ShareUnit }) {
  const { link, saving, stale, save, stop } = useLessonLink(lesson, unit);
  const [showing, setShowing] = useState(false);
  const [closing, setClosing] = useState(false);
  const open = () => void save().then((ok) => ok && setShowing(true));

  return (
    <AccessRow
      actions={
        link && (
          <>
            {stale && (
              <Button variant="ghost" disabled={saving} onClick={open} className={cn(ROW_ACTION, "text-warning-ink")}>
                更新內容
              </Button>
            )}
            <Button variant="ghost" aria-label={`${lesson.title}的 QR code 與連結`} onClick={() => setShowing(true)} className={ROW_ACTION}>
              <QrCode className="size-4" aria-hidden />
              QR code
            </Button>
          </>
        )
      }
    >
      <AccessMenu name={lesson.title} level={link ? "link" : "private"} levels={LESSON_LEVELS} busy={saving} onPick={(next) => (next === "link" ? open() : setClosing(true))} />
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
    </AccessRow>
  );
}
