"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Input } from "@/components/atoms/shadcn/input";
import { MyPage, Pill, toastRemoved } from "@/components/my/MyPage";
import { BankEditor } from "@/components/organisms/BankEditor";
import { DIFFICULTY_DOT } from "@/components/organisms/QuestionPreview";
import { bankFull, saveBank, templateQuestions, useBankTools } from "@/components/organisms/useBankTools";
import { noteRestored } from "@/lib/library/state";
import { copyTitle, MAX_BANKS, useQuestionLibrary, type BankDraft, type SavedBank } from "@/lib/questions/library";
import { DIFFICULTIES, DIFFICULTY_LABEL, difficultyOf } from "@/lib/questions/types";
import { cn } from "@/lib/utils";
import { Copy, Plus, Trash2, Upload } from "lucide-react";
import { useState } from "react";

const ICON = "text-muted-foreground hover:text-ink hover:bg-sand size-11 shrink-0 rounded-full transition-[background-color,color,transform] duration-hover active:scale-[0.97]";
/** 超過這個數才需要找 */
const SEARCH_FROM = 8;

export function BankList() {
  const { banks, removeBank } = useQuestionLibrary();
  const [editing, setEditing] = useState<BankDraft | null>(null);
  const [query, setQuery] = useState("");
  const [dragging, setDragging] = useState(false);
  const { errors, importFile, copied, downloadTemplate } = useBankTools({ allowShort: true, templateName: "TeachBox100 題庫範本.xlsx" });
  const word = banks.length > SEARCH_FROM ? query.trim().toLowerCase() : "";
  const shown = banks.filter((b) => b.title.toLowerCase().includes(word));

  const remove = (bank: SavedBank) => {
    removeBank(bank.id);
    toastRemoved(bank.title, () => useQuestionLibrary.setState((s) => ({ banks: [noteRestored("bank", bank), ...s.banks] })));
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void importFile(e.dataTransfer.files[0]);
      }}
      className={cn("rounded-3xl outline-offset-[1rem]", dragging && "outline-ink outline-2 outline-dashed")}
    >
      <MyPage
        description="出題遊戲共用這裡的題庫，改一次就好。"
        count={banks.length}
        max={MAX_BANKS}
        unit="份"
        empty={{ image: "/images/covers/cutout/question-bank.webp", title: "還沒有題庫", text: ["自己出題，或匯入 Excel。", "存好之後，每個出題遊戲都選得到。"] }}
        actions={
          <>
            <Pill onClick={() => bankFull() || setEditing({ title: "", questions: templateQuestions(), off: [] })}>
              <Plus className="size-5" aria-hidden />
              新增題庫
            </Pill>
            <Pill asChild soft className="focus-within:ring-ring cursor-pointer focus-within:ring-2">
              <label>
                <Upload className="size-5" aria-hidden />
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
            </Pill>
          </>
        }
        more={
          <p>
            想讓 AI 出題？下載範本時會一起複製提示詞，貼給 AI 就好。
            <button
              type="button"
              onClick={downloadTemplate}
              className="text-ink focus-visible:ring-ring mt-1 flex h-9 cursor-pointer items-center rounded font-bold underline decoration-1 underline-offset-4 outline-none hover:decoration-2 focus-visible:ring-2"
            >
              {copied ? "已複製提示詞" : "下載題庫範本"}
            </button>
          </p>
        }
      >
        {banks.length > SEARCH_FROM && (
          <Input
            type="search"
            aria-label="找題庫"
            placeholder="找題庫"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="bg-paper ring-ink/15 mb-3 h-12 rounded-full border-0 px-5 text-base ring-1"
          />
        )}
        {shown.length === 0 && <p className="text-body text-ink-soft py-10 text-center">沒有符合「{query.trim()}」的題庫。</p>}
        <ul className="space-y-2.5">
          {shown.map((bank) => (
            <li key={bank.id} className="bg-paper ring-ink/10 has-[button:first-child:hover]:ring-ink/30 duration-hover flex items-center rounded-2xl pr-2 ring-1 transition-shadow">
              <button
                type="button"
                aria-label={`編輯${bank.title}`}
                onClick={() => setEditing(bank)}
                className="focus-visible:ring-ring min-w-0 flex-1 cursor-pointer rounded-2xl py-4 pl-5 text-left outline-none focus-visible:ring-2 md:pl-6"
              >
                <span className="text-h3 line-clamp-2">{bank.title}</span>
                <span className="text-caption text-ink-soft mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                  <span className="text-ink font-bold">{bank.questions.length} 題</span>
                  {DIFFICULTIES.map((d) => {
                    const n = bank.questions.filter((q) => difficultyOf(q) === d).length;
                    return (
                      n > 0 && (
                        <span key={d} className="flex items-center gap-1.5">
                          <span className={cn("size-2 rounded-full", DIFFICULTY_DOT[d])} aria-hidden />
                          {DIFFICULTY_LABEL[d]} {n}
                        </span>
                      )
                    );
                  })}
                  {bank.off.length > 0 && <span>停用 {bank.off.length}</span>}
                </span>
              </button>
              <Button
                variant="ghost"
                size="icon"
                className={ICON}
                aria-label={`複製${bank.title}`}
                onClick={() => saveBank({ title: copyTitle(bank.title, banks), questions: bank.questions, off: bank.off })}
              >
                <Copy className="size-5" aria-hidden />
              </Button>
              <Button variant="ghost" size="icon" className={ICON} aria-label={`刪除${bank.title}`} onClick={() => remove(bank)}>
                <Trash2 className="size-5" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      </MyPage>
      {errors.length > 0 && (
        <ul role="alert" className="bg-danger-soft text-danger-ink mt-6 max-h-40 overflow-y-auto rounded-2xl px-5 py-4 text-sm leading-[1.75]">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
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
    </div>
  );
}
