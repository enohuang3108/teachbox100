"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { ConfirmDialog } from "@/components/atoms/ConfirmDialog";
import { MyList } from "@/components/my/MyList";
import { BankEditor } from "@/components/organisms/BankEditor";
import { DIFFICULTY_DOT } from "@/components/organisms/QuestionPreview";
import { bankFull, saveBank, templateQuestions, useBankTools } from "@/components/organisms/useBankTools";
import { copyTitle, MAX_BANKS, useQuestionLibrary, type BankDraft, type SavedBank } from "@/lib/questions/library";
import { DIFFICULTIES, DIFFICULTY_LABEL, difficultyOf } from "@/lib/questions/types";
import { cn } from "@/lib/utils";
import { Copy, Download, Plus, Trash2, Upload } from "lucide-react";
import { useState } from "react";

const PRESS = "transition-transform duration-press ease-out active:scale-[0.97]";
const ICON = cn("text-muted-foreground size-10 shrink-0 rounded-full", PRESS);

export function BankList() {
  const { banks, removeBank } = useQuestionLibrary();
  const [editing, setEditing] = useState<BankDraft | null>(null);
  const [removing, setRemoving] = useState<SavedBank | null>(null);
  const { errors, importFile, copied, downloadTemplate } = useBankTools({ allowShort: true, templateName: "TeachBox100 題庫範本.xlsx" });

  return (
    <>
    <MyList
      description="所有出題遊戲共用，改一次每個遊戲都會更新。"
      empty="還沒有題庫。按「新增題庫」在這裡出題，或匯入 Excel。"
      count={banks.length}
      max={MAX_BANKS}
      actions={
        <>
          <Button asChild variant="outline" className={cn("focus-within:ring-ring cursor-pointer rounded-full focus-within:ring-2", PRESS)}>
            <label>
              <Upload className="size-4" aria-hidden />
              匯入 Excel
              <input
                type="file"
                accept=".xlsx,.xls"
                className="sr-only"
                onChange={(e) => {
                  void importFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </Button>
          <Button className={cn("rounded-full font-bold", PRESS)} onClick={() => bankFull() || setEditing({ title: "", questions: templateQuestions(), off: [] })}>
            <Plus className="size-4" aria-hidden />
            新增題庫
          </Button>
        </>
      }
    >
      <ul className="border-border bg-card divide-border divide-y overflow-hidden rounded-2xl border">
        {banks.map((bank) => (
          <li key={bank.id} className="flex items-center gap-1 pr-2">
            <button
              type="button"
              aria-label={`編輯${bank.title}`}
              onClick={() => setEditing(bank)}
              className="hover:bg-accent focus-visible:ring-ring duration-hover min-w-0 flex-1 cursor-pointer px-5 py-4 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset"
            >
              <span className="text-h3 text-ink block truncate">{bank.title}</span>
              <span className="text-caption text-muted-foreground mt-1 flex flex-wrap items-center gap-x-3">
                <span>{bank.questions.length} 題</span>
                {DIFFICULTIES.map((d) => (
                  <span key={d} className="flex items-center gap-1.5">
                    <span className={cn("size-2 rounded-full", DIFFICULTY_DOT[d])} aria-hidden />
                    {DIFFICULTY_LABEL[d]} {bank.questions.filter((q) => difficultyOf(q) === d).length}
                  </span>
                ))}
                {bank.off.length > 0 && <span>停用 {bank.off.length}</span>}
                <span className="max-sm:hidden">{new Date(bank.updatedAt).toLocaleDateString("zh-TW")} 更新</span>
              </span>
            </button>
            <Button
              variant="ghost"
              size="icon"
              className={ICON}
              aria-label={`複製${bank.title}`}
              onClick={() => saveBank({ title: copyTitle(bank.title, banks), questions: bank.questions, off: bank.off })}
            >
              <Copy className="size-4" aria-hidden />
            </Button>
            <Button variant="ghost" size="icon" className={ICON} aria-label={`刪除${bank.title}`} onClick={() => setRemoving(bank)}>
              <Trash2 className="size-4" aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
    </MyList>
    {errors.length > 0 && (
      <ul role="alert" className="bg-danger-soft text-danger-ink mt-4 max-h-40 overflow-y-auto rounded-xl px-4 py-3 text-sm leading-[1.75]">
        {errors.map((error) => (
          <li key={error}>{error}</li>
        ))}
      </ul>
    )}
    <div className="border-border mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
      <p className="text-body text-muted-foreground max-w-md">想讓 AI 幫忙出題？範本會附一段提示詞，貼給 AI 就能產生可以匯入的題庫。</p>
      <Button variant="outline" className={cn("rounded-full", PRESS)} onClick={downloadTemplate}>
        <Download className="size-4" aria-hidden />
        {/* 兩段文字疊在同一格，換字時按鈕寬度不變 */}
        <span className="grid">
          <span className={cn("col-start-1 row-start-1", copied && "invisible")}>下載題庫範本</span>
          <span className={cn("col-start-1 row-start-1", !copied && "invisible")}>已複製提示詞</span>
        </span>
      </Button>
    </div>
    {editing && (
      <BankEditor
        initial={editing}
        allowShort
        onClose={() => setEditing(null)}
        onSave={(draft) => {
          if (saveBank(draft)) setEditing(null);
        }}
      />
    )}
    <ConfirmDialog
      open={removing !== null}
      title={`要刪除「${removing?.title ?? ""}」嗎？`}
      description="刪掉就找不回來，選用這份題庫的遊戲會改用內建題庫。"
      cancel="取消"
      confirm="刪除"
      onCancel={() => setRemoving(null)}
      onConfirm={() => {
        if (removing) removeBank(removing.id);
        setRemoving(null);
      }}
    />
    </>
  );
}
