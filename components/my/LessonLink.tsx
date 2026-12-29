"use client";

import { ConfirmDialog } from "@/components/atoms/ConfirmDialog";
import { Button } from "@/components/atoms/shadcn/button";
import { Switch } from "@/components/atoms/shadcn/switch";
import { LinkCard } from "@/components/organisms/LinkCard";
import { basisOf, closeLink, openLink } from "@/lib/lessons/link";
import type { Lesson } from "@/lib/lessons/library";
import { lostNotice, openLesson } from "@/lib/lessons/setup";
import type { LessonLinks } from "@/lib/library/items";
import { useQuestionLibrary } from "@/lib/questions/library";
import type { ShareUnit } from "@/lib/share/units";
import { track } from "@/lib/track";
import { cn } from "@/lib/utils";
import { QrCode } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const PILL = "text-ink hover:bg-sand h-9 rounded-full px-3 font-bold transition-[background-color,transform] active:scale-[0.97]";

/** 課程清單上每一堂的分享開關，跟題庫的共享同一套長相。登入才有：伺服器要知道連結是誰的，才收得回來 */
export function LessonLink({ lesson, unit, unitTitle, link }: { lesson: Lesson; unit: ShareUnit; unitTitle: string; link?: LessonLinks[string] }) {
  const banks = useQuestionLibrary((s) => s.banks);
  const bank = banks.find((b) => b.id === lesson.bank?.id);
  const [saving, setSaving] = useState(false);
  const [showing, setShowing] = useState(false);
  const [closing, setClosing] = useState(false);
  const basis = basisOf(lesson, bank);
  const stale = !!link && link.basis !== basis;

  const run = async (act: () => Promise<void>, failed: string) => {
    setSaving(true);
    try {
      await act();
      return true;
    } catch (error) {
      toast.error((error as Error).message === "413" ? (unit === "memory" ? "圖片過大，請減少照片再分享" : "內容過大，請減少題目再分享") : failed);
      return false;
    } finally {
      setSaving(false);
    }
  };
  const save = async () => {
    const opened = await openLesson(unit, lesson, banks);
    if (!opened) return void toast.error("這堂課讀不出來，沒辦法分享");
    if (opened.lost !== null) toast.warning(lostNotice(opened.lost), { duration: 8_000 });
    const fresh = !link;
    if (!(await run(() => openLink(lesson, opened.config, basis), fresh ? "沒有分享，請檢查網路再試一次" : "連結沒有更新，請檢查網路再試一次"))) return;
    if (fresh) track("share", { unit });
    setShowing(true);
  };

  return (
    <div className="border-ink/8 flex min-h-12 w-full flex-wrap items-center gap-x-3 gap-y-1 border-t py-1.5 pr-3 pl-5 text-sm">
      <label className="flex cursor-pointer items-center gap-2.5 py-1.5">
        <Switch aria-label={`分享${lesson.title}`} checked={!!link} disabled={saving} onCheckedChange={(on) => (on ? void save() : setClosing(true))} />
        <span className={cn("font-bold", link ? "text-ink" : "text-muted-foreground")}>{saving ? "處理中…" : link ? "分享中" : "沒有分享"}</span>
      </label>
      {link && <span className="text-muted-foreground tabular-nums">{new Date(link.expiresAt).toLocaleDateString("zh-TW")} 前</span>}
      {link && (
        <span className="ml-auto flex gap-1">
          {stale && (
            <Button variant="ghost" disabled={saving} onClick={() => void save()} className={cn(PILL, "text-warning-ink")}>
              更新連結
            </Button>
          )}
          <Button variant="ghost" aria-label={`${lesson.title}的 QR code 與連結`} onClick={() => setShowing(true)} className={PILL}>
            <QrCode className="size-4" aria-hidden />
            QR code
          </Button>
        </span>
      )}
      {showing && link && (
        <LinkCard
          title={lesson.title}
          detail={stale ? "分享之後改過，連結還是舊的內容。按「更新連結」換成新的，網址不變。" : [unitTitle, lesson.bank && `題庫：${bank?.title ?? lesson.bank.title}`].filter(Boolean).join("・")}
          link={{ state: "ok", url: `${location.origin}/s/${link.id}`, expiresAt: link.expiresAt }}
          onClose={() => setShowing(false)}
        />
      )}
      {closing && (
        <ConfirmDialog
          open
          title="要停止分享嗎？"
          description="拿到連結的人馬上打不開。之後再打開，會是新的連結。"
          cancel="取消"
          confirm="停止分享"
          onCancel={() => setClosing(false)}
          onConfirm={() => {
            setClosing(false);
            void run(() => closeLink(lesson.id), "還在分享，請檢查網路再試一次");
          }}
        />
      )}
    </div>
  );
}
