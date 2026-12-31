"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { AccessRow, QrButton, ROW_ACTION, UpdateButton } from "@/components/my/AccessMenu";
import { LessonShareCard, StopSharing, useLessonLink } from "@/components/organisms/LessonShare";
import type { Lesson } from "@/lib/lessons/library";
import type { ShareUnit } from "@/lib/share/units";
import { Share2 } from "lucide-react";
import { useState } from "react";

/** 課程清單上的分享：沒分享是「分享課程」，分享了是 QR code 與「停止分享」。登入才有：伺服器要知道連結是誰的，才收得回來 */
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
            <QrButton title={lesson.title} tight={stale} onClick={() => setShowing(true)} />
            <Button variant="ghost" aria-label={`停止分享${lesson.title}`} disabled={saving} onClick={() => setClosing(true)} className={ROW_ACTION}>
              停止分享
            </Button>
          </>
        )
      }
    >
      {!link && (
        <Button variant="ghost" aria-label={`分享課程${lesson.title}`} disabled={saving} onClick={open} className={ROW_ACTION}>
          <Share2 className="size-4" aria-hidden />
          分享課程
        </Button>
      )}
      {link && !stale && <span className="text-ink-soft px-3 font-bold">分享中</span>}
      {stale && <UpdateButton level="link" busy={saving} onClick={open} />}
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
