"use client";

import { useState } from "react";
import { Download, Upload } from "lucide-react";
import { Button } from "@/components/atoms/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/atoms/shadcn/dialog";
import { makeBackup, parseBackup, restoreBackup } from "@/lib/backup";
import { useQuestionLibrary } from "@/lib/questions/library";
import { useRosterLibrary } from "@/lib/rosters/library";
import { cn } from "@/lib/utils";

const PRESS = "transition-transform duration-press ease-out active:scale-[0.97]";
const today = () => new Date().toLocaleDateString("sv-SE");

/** 換電腦時把班級名單與題庫帶走。題庫與名單的步驟都放這顆 */
export function BackupButton() {
  const rosters = useRosterLibrary((s) => s.rosters.length);
  const banks = useQuestionLibrary((s) => s.banks.length);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(makeBackup())], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `TeachBox100 備份 ${today()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const upload = async (file: File | undefined) => {
    if (!file) return;
    const backup = parseBackup(await file.text().catch(() => ""));
    if (!backup) return setResult({ ok: false, text: "這不是 TeachBox100 的備份檔，或檔案壞了。原本的資料沒有動。" });
    restoreBackup(backup);
    setResult({ ok: true, text: `匯入 ${backup.rosters.length} 份名單、${backup.banks.length} 份題庫。` });
  };

  return (
    <Dialog onOpenChange={() => setResult(null)}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-ink rounded-full">
          換電腦／備份
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-card max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-h3 text-ink">換電腦／備份</DialogTitle>
          <DialogDescription>
            班級名單和題庫只存在這台裝置。匯出成檔案，到另一台匯入就能接著用。
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Button variant="outline" size="lg" disabled={!rosters && !banks} onClick={download} className={cn("w-full rounded-full", PRESS)}>
            <Download className="size-4" aria-hidden />
            匯出（{rosters} 份名單、{banks} 份題庫）
          </Button>
          <Button asChild variant="outline" size="lg" className={cn("focus-within:ring-ring w-full cursor-pointer rounded-full focus-within:ring-2", PRESS)}>
            <label>
              <Upload className="size-4" aria-hidden />
              匯入備份檔
              <input
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(e) => {
                  upload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </Button>
        </div>
        <p className="text-caption text-muted-foreground">檔案裡有學生姓名，請自己保管好。匯入不會刪掉這台原本的資料。</p>
        {result && (
          <p role="status" className={cn("rounded-xl px-4 py-3 text-sm", result.ok ? "bg-success-soft text-success-ink" : "bg-danger-soft text-danger-ink")}>
            {result.text}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
