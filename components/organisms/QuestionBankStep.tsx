"use client";

import { SyncButton } from "@/components/my/Account";
import { useState } from "react";
import { Download, Eye, Pencil, Plus, Search, Upload } from "lucide-react";
import { IconButton, IconTips } from "@/components/atoms/IconButton";
import { Button } from "@/components/atoms/shadcn/button";
import { RadioGroup, RadioGroupItem } from "@/components/atoms/shadcn/radio-group";
import { OptionPills } from "@/components/molecules/OptionPills";
import { BankEditor } from "@/components/organisms/BankEditor";
import { JoinedBankViewer } from "@/components/organisms/JoinedBankViewer";
import { saveEdited, useBankTools } from "@/components/organisms/useBankTools";
import { SharedBanksDialog } from "@/components/organisms/SharedBanksDialog";
import { AnswerLengthNotice, DIFFICULTY_DOT } from "@/components/organisms/QuestionPreview";
import { bankFull } from "@/lib/library/full";
import { activeQuestions, findBank, useQuestionLibrary, type BankDraft } from "@/lib/questions/library";
import { DIFFICULTIES, DIFFICULTY_LABEL, difficultyOf, type Question } from "@/lib/questions/types";
import { SELECTED_OPTION } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";

const PRESS = "transition-transform duration-press ease-out active:scale-[0.97]";

const updated = (ms: number) =>
  new Date(ms).toLocaleString("zh-TW", { dateStyle: "short", timeStyle: "short" });

/**
 * 出題遊戲共用的「題庫」步驟：存在這個瀏覽器、各遊戲共用的題庫。示範題庫只在還沒有題庫，或這個遊戲正選著它時才列。
 * 清單單選、整個清單都能拖 Excel 進來、鉛筆開編輯器。遊戲只決定自己選哪份、能出哪些題。
 */
export function QuestionBankStep({
  builtIn,
  playable,
  bankId,
  onSelect,
  allowShort,
  templateName,
  ordered = false,
  onOrderedChange,
}: {
  builtIn: Question[];
  /** 這個遊戲出得了的題目；清單上的難度題數照這個算 */
  playable: (questions: Question[]) => Question[];
  bankId: string | null;
  onSelect: (id: string | null) => void;
  allowShort: boolean;
  /** 下載範本的檔名，例如「領地戰題庫範本.xlsx」 */
  templateName: string;
  /** 出題順序：false 隨機、true 依照題庫順序；各遊戲自己記。兩隊搶答的遊戲不給，就不顯示 */
  ordered?: boolean;
  onOrderedChange?: (ordered: boolean) => void;
}) {
  const { banks, removeBank } = useQuestionLibrary();
  const [skipped, setSkipped] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [editing, setEditing] = useState<BankDraft | null>(null);
  const [finding, setFinding] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const viewed = findBank(banks, viewing);
  const saved = findBank(banks, bankId);
  // 從示範題庫點到別份時先留著：當場拿掉的話，整個清單會在手指底下往上跳
  const [leftSample, setLeftSample] = useState(false);
  const sample = !saved || leftSample;
  const active = saved ? activeQuestions(saved) : builtIn;
  const { errors, importFile, copied, downloadTemplate } = useBankTools({
    allowShort,
    templateName,
    onImported: (id, questions) => {
      // 題庫各遊戲共用，簡答題照存；這個遊戲出不了的講清楚，老師很可能直接拿大富翁的檔過來
      setSkipped(questions.length - playable(questions).length);
      onSelect(id);
    },
  });
  const readFile = (file: File | undefined) => {
    setSkipped(0);
    void importFile(file);
  };

  const rows = [
    ...(sample ? [{ id: "default", title: "示範題庫", questions: playable(builtIn), off: 0, time: "" }] : []),
    ...banks.map((b) => ({
      id: b.id,
      title: b.title,
      questions: playable(activeQuestions(b)),
      off: b.off.length,
      time: b.from ? `來自${b.from.author}` : updated(b.updatedAt),
    })),
  ];

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-h3 text-ink whitespace-nowrap">要用哪份題庫？</h3>
        <SyncButton href="/my/banks" />
      </header>
      {/* 整個清單都收拖進來的 Excel */}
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
          readFile(e.dataTransfer.files[0]);
        }}
        className={cn(
          "overflow-hidden rounded-2xl border transition-[background-color,border-color] duration-hover",
          dragging ? "border-ink bg-secondary ring-1 ring-ink" : "border-border",
        )}
      >
        <RadioGroup
          aria-label="題庫"
          value={saved ? saved.id : "default"}
          onValueChange={(v) => {
            if (!saved) setLeftSample(true);
            onSelect(v === "default" ? null : v);
          }}
          className="gap-0"
        >
          <IconTips>
          {rows.map((b) => {
            const own = banks.find((x) => x.id === b.id);
            return (
              <div key={b.id} className="group flex items-center border-b border-border last:border-b-0">
                <label
                  htmlFor={`bank-${b.id}`}
                  className={cn(
                    "flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-3 transition-colors duration-hover",
                    SELECTED_OPTION,
                  )}
                >
                  <RadioGroupItem value={b.id} id={`bank-${b.id}`} />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-sm font-semibold text-ink">{b.title}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-caption text-muted-foreground">
                      {DIFFICULTIES.map((d) => (
                        <span key={d} className="flex items-center gap-1.5">
                          <span className={cn("size-2 rounded-full", DIFFICULTY_DOT[d])} aria-hidden />
                          {DIFFICULTY_LABEL[d]} {b.questions.filter((q) => difficultyOf(q) === d).length}
                        </span>
                      ))}
                      {b.off > 0 && <span>停用 {b.off}</span>}
                      {/* 手機放不下右邊那一欄：來自誰排到下面，更新時間不顯示，名稱才看得完 */}
                      {b.time && banks.find((x) => x.id === b.id)?.from && <span className="sm:hidden">{b.time}</span>}
                    </span>
                  </span>
                  {b.time && <span className="max-w-[40%] shrink-0 truncate text-caption text-muted-foreground max-sm:hidden">{b.time}</span>}
                </label>
                <IconButton
                  tip={own?.from ? "查看" : "編輯"}
                  label={`${own?.from ? "查看" : "編輯"}${b.title}`}
                  className="mx-2"
                  onClick={() =>
                    own?.from
                      ? setViewing(own.id)
                      : setEditing(
                          own
                            ? own
                            : { title: "示範題庫（我的版本）", questions: builtIn, off: [] },
                        )
                  }
                >
                  {own?.from ? <Eye className="size-4" aria-hidden /> : <Pencil className="size-4" aria-hidden />}
                </IconButton>
              </div>
            );
          })}
          </IconTips>
        </RadioGroup>
        {/* relative：看不見的檔案欄位要關在這裡，不然它拿到焦點時整張設定卡會被往上推 */}
        <label className="relative flex cursor-pointer items-center gap-3 border-t border-dashed border-border px-4 py-3 text-sm font-semibold text-muted-foreground transition-colors duration-hover hover:bg-muted/60">
          <Upload className="size-4" aria-hidden />
          匯入 .xlsx（點這裡選檔，或拖進清單）
          <input
            type="file"
            accept=".xlsx,.xls"
            className="sr-only"
            onChange={(e) => {
              readFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <div>
        <p className="text-caption text-muted-foreground mb-2">想用 AI 出題？下載範本和提示詞，貼給 AI 就好。</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className={cn("rounded-full", PRESS)} onClick={() => setFinding(true)}>
            <Search className="size-4" aria-hidden />
            搜尋公開題庫
          </Button>
          <Button
            variant="outline"
            size="sm"
            className={cn("rounded-full", PRESS)}
            onClick={() => bankFull() || setEditing({ title: "", questions: [], off: [] })}
          >
            <Plus className="size-4" aria-hidden />
            在瀏覽器出題
          </Button>
          <Button variant="outline" size="sm" className={cn("rounded-full", PRESS)} onClick={downloadTemplate}>
            <Download className="size-4" aria-hidden />
            {/* 兩段文字疊在同一格，寬度固定取長的那段，換字不會把按鈕擠到下一行 */}
            <span className="grid">
              <span className={cn("col-start-1 row-start-1", copied && "invisible")}>下載範本和提示詞</span>
              <span className={cn("col-start-1 row-start-1", !copied && "invisible")}>已複製提示詞</span>
            </span>
          </Button>
        </div>
      </div>
      {skipped > 0 && (
        <p className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning-ink">
          這個遊戲出不了其中 {skipped} 題（例如簡答題），會略過；題庫裡照樣保留，其他遊戲可以用。
        </p>
      )}
      {errors.length > 0 && (
        <ul className="max-h-40 overflow-y-auto rounded-xl bg-danger-soft px-4 py-3 text-sm leading-[1.75] text-danger-ink">
          {errors.map((er, i) => (
            <li key={i}>{er}</li>
          ))}
        </ul>
      )}
      {onOrderedChange && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-ink">出題順序</p>
          <OptionPills
            name="question-order"
            value={ordered ? "ordered" : "random"}
            options={[
              { value: "random", label: "隨機" },
              { value: "ordered", label: "依照題庫順序" },
            ]}
            onChange={(v) => onOrderedChange(v === "ordered")}
          />
        </div>
      )}
      <AnswerLengthNotice questions={playable(active)} />
      {finding && <SharedBanksDialog onUse={onSelect} onClose={() => setFinding(false)} />}
      {viewed && (
        <JoinedBankViewer
          bank={viewed}
          onSavedAsOwn={onSelect}
          onClose={() => setViewing(null)}
          onRemove={() => {
            setViewing(null);
            removeBank(viewed.id);
            if (bankId === viewed.id) onSelect(null);
          }}
        />
      )}
      {editing && (
        <BankEditor
          initial={editing}
          allowShort={allowShort}
          onClose={() => setEditing(null)}
          onSave={(draft) => {
            const id = saveEdited(draft);
            if (!id) return null;
            onSelect(id);
            setEditing(null);
            return id;
          }}
          onDelete={
            editing.id
              ? () => {
                  removeBank(editing.id!);
                  if (bankId === editing.id) onSelect(null);
                  setEditing(null);
                }
              : undefined
          }
        />
      )}
    </section>
  );
}
